-- 242_liga_aviso_fila.sql: aviso de fila quase cheia (spec em docs/conduta/spec.md, "Aviso de fila quase cheia").
-- Cada entrada nova na fila confere a região: com 6 ou mais (fora baixa prioridade e bloqueados) e menos de 10, e
-- sem aviso nos últimos 30 minutos, nasce um aviso. O cron das partidas posta no Discord e a barra do site mostra.
-- O aviso de teste (todos os contados são de teste) nunca bloqueia nem é bloqueado pelo real.
-- Teste: scripts/seguranca/conduta.sql.

create table if not exists public.liga_avisos_fila (
  id uuid primary key default gen_random_uuid(),
  regiao text not null,
  jogadores int not null,
  total int not null,
  is_test boolean not null default false,
  criado_em timestamptz not null default now(),
  discord_tentando_desde timestamptz,
  discord_postado_em timestamptz,
  discord_message_id text,
  discord_erro text
);
create index if not exists idx_liga_avisos_fila_regiao on public.liga_avisos_fila (regiao, is_test, criado_em desc);
create index if not exists idx_liga_avisos_fila_pendentes on public.liga_avisos_fila (criado_em) where discord_postado_em is null;

alter table public.liga_avisos_fila enable row level security;
revoke all on public.liga_avisos_fila from anon, authenticated;

-- Quantos esperam na região e podem completar partida juntos (fora baixa prioridade e bloqueados), e se todos são
-- de teste. A mesma janela de sinal de vida da formação de partida.
create or replace function public.liga_fila_contagem(p_regiao text)
returns table (jogadores int, todos_teste boolean)
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int, coalesce(bool_and(coalesce(p.is_tester, false)), false)
  from public.match_queue mq
  left join public.profiles p on p.id = mq.user_id
  where mq.status = 'waiting'
    and mq.proposal_id is null
    and mq.last_heartbeat > now() - interval '45 seconds'
    and mq.region = p_regiao
    and not public._conduta_bloqueado(mq.user_id)
    and public._conduta_baixa_prioridade(mq.user_id) = 0;
$$;

create or replace function public._liga_aviso_fila_verificar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_regiao text := coalesce(new.region, 'BR');
  v_cfg record;
  v_n int;
  v_teste boolean;
begin
  if new.status <> 'waiting' then return null; end if;
  -- Duas entradas ao mesmo tempo não criam dois avisos: a segunda espera e vê o da primeira.
  perform pg_advisory_xact_lock(hashtext('liga_aviso_fila:' || v_regiao));
  select c.aviso_fila_minimo, c.aviso_fila_total, c.aviso_fila_intervalo_minutos into v_cfg from public.conduta_config c where c.id = 1;
  if not found then return null; end if;
  select f.jogadores, f.todos_teste into v_n, v_teste from public.liga_fila_contagem(v_regiao) f;
  if v_n < v_cfg.aviso_fila_minimo or v_n >= v_cfg.aviso_fila_total then return null; end if;
  if exists (
    select 1 from public.liga_avisos_fila a
    where a.regiao = v_regiao and a.is_test = v_teste
      and a.criado_em > now() - make_interval(mins => v_cfg.aviso_fila_intervalo_minutos)
  ) then
    return null;
  end if;
  insert into public.liga_avisos_fila (regiao, jogadores, total, is_test) values (v_regiao, v_n, v_cfg.aviso_fila_total, v_teste);
  return null;
end;
$$;

drop trigger if exists trg_liga_aviso_fila on public.match_queue;
create trigger trg_liga_aviso_fila
  after insert on public.match_queue
  for each row execute function public._liga_aviso_fila_verificar();

revoke all on function public.liga_fila_contagem(text) from public, anon, authenticated;
grant execute on function public.liga_fila_contagem(text) to service_role;
revoke all on function public._liga_aviso_fila_verificar() from public, anon, authenticated;
