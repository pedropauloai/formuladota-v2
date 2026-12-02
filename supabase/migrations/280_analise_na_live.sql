-- 280_analise_na_live.sql: o pedido da análise na live, benefício do Battlepass (pedido do PPA em 02/12/2026: "Se ela
-- for assinante, ela tem o direito de ganhar uma análise por mês na live"). Quem assina escolhe uma partida dela em
-- Minhas partidas e, se quiser, escreve uma linha; o PPA marca "analisada" (com o link do momento no VOD) ou "recusada"
-- (com o motivo, e a recusa devolve o direito). Uma por janela de 30 dias do período pago (o mensal tem uma; o anual,
-- 12) e nenhuma nova com um pedido na fila: as duas regras ficam em índices únicos, além da função.
-- Leitura: cada um lê só os seus pedidos. Escrita: só o servidor (service role), pelas funções abaixo. Só cria coisas
-- novas. Spec: docs/battlepass/analise.md. Teste: scripts/seguranca/analise-na-live.sql.

-- 1. Os pedidos. Herói, resultado e medalha ficam gravados na hora do pedido: a fila do PPA mostra sem ir à OpenDota.
create table if not exists public.analise_live_pedidos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  dota_match_id bigint not null check (dota_match_id > 0),
  fonte text not null check (fonte in ('ranked', 'liga')),
  heroi_id smallint check (heroi_id is null or heroi_id >= 0),
  vitoria boolean,
  -- A medalha da Valve na partida (dezena = medalha, unidade = estrela); null sem medalha pública.
  rank_tier smallint check (rank_tier is null or rank_tier between 10 and 89),
  nota text check (nota is null or (char_length(nota) between 1 and 140 and nota !~ '[[:cntrl:]]')),
  status text not null default 'na_fila' check (status in ('na_fila', 'analisada', 'recusada')),
  -- A janela de 30 dias em que o pedido nasceu (analise_live_janela): o começo é a chave do "um por período".
  periodo_inicio timestamptz not null,
  periodo_fim timestamptz not null,
  vod_url text check (vod_url is null or (char_length(vod_url) <= 500 and vod_url ~* '^https://\S+$')),
  motivo text check (motivo is null or (char_length(motivo) between 1 and 140 and motivo !~ '[[:cntrl:]]')),
  decidido_em timestamptz,
  decidido_por uuid references public.profiles(id) on delete set null,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint analise_live_periodo check (periodo_fim > periodo_inicio),
  constraint analise_live_decisao check (
    (status = 'na_fila' and decidido_em is null and vod_url is null and motivo is null)
    or (status = 'analisada' and decidido_em is not null and motivo is null)
    or (status = 'recusada' and decidido_em is not null and motivo is not null and vod_url is null)
  )
);

-- Um pedido na fila por pessoa, e um pedido que vale (na fila ou analisado) por janela: a recusa libera os dois.
create unique index if not exists analise_live_um_aberto
  on public.analise_live_pedidos (user_id, is_test) where status = 'na_fila';
create unique index if not exists analise_live_um_por_periodo
  on public.analise_live_pedidos (user_id, is_test, periodo_inicio) where status in ('na_fila', 'analisada');
create index if not exists analise_live_fila
  on public.analise_live_pedidos (is_test, created_at) where status = 'na_fila';
create index if not exists analise_live_por_pessoa
  on public.analise_live_pedidos (user_id, created_at desc);

alter table public.analise_live_pedidos enable row level security;
revoke all on public.analise_live_pedidos from anon, authenticated;
grant select on public.analise_live_pedidos to authenticated;
grant select, insert, update, delete on public.analise_live_pedidos to service_role;

drop policy if exists analise_live_pedidos_dono_le on public.analise_live_pedidos;
create policy analise_live_pedidos_dono_le on public.analise_live_pedidos
  for select to authenticated
  using (user_id = (select auth.uid()));

drop trigger if exists analise_live_pedidos_updated_at on public.analise_live_pedidos;
create trigger analise_live_pedidos_updated_at before update on public.analise_live_pedidos
  for each row execute function public.handle_updated_at();

-- 2. A janela de 30 dias de um período em que p_agora cai: o período tem max(1, dias / 30) janelas (o mensal de 28 a 59
--    dias, uma; o anual, 12), a última vai até o fim, e depois do fim (a folga do cartão) vale a última. Em segundos,
--    para o fuso do banco não mexer na conta. A mesma regra de janelaDoPeriodo (src/lib/analise/live.ts).
create or replace function public.analise_live_janela_de(p_inicio timestamptz, p_fim timestamptz, p_agora timestamptz)
returns table (inicio timestamptz, fim timestamptz, indice integer, total integer)
language sql
stable
set search_path = public
as $$
  with b as (
    select greatest(1, floor((extract(epoch from p_fim) - extract(epoch from p_inicio)) / 2592000))::integer as total,
           floor((extract(epoch from p_agora) - extract(epoch from p_inicio)) / 2592000)::integer as k
     where p_inicio is not null and p_fim is not null and p_agora is not null and p_fim > p_inicio
  ), c as (
    select b.total, least(greatest(b.k, 0), b.total - 1) as k from b
  )
  select p_inicio + make_interval(secs => c.k * 2592000),
         case when c.k = c.total - 1 then p_fim else p_inicio + make_interval(secs => (c.k + 1) * 2592000) end,
         c.k + 1,
         c.total
    from c;
$$;

-- 3. A janela que vale agora para a pessoa: a do pagamento pago mais recente que já começou (o Pix pago adiantado só
--    vale quando o período dele chega); sem pagamento, a da própria assinatura do Battlepass (do começo até a data do
--    fim). A mesma regra de periodoPago (src/lib/analise/live.ts). Não confere se o Battlepass está ativo.
create or replace function public.analise_live_janela(p_user_id uuid, p_is_test boolean, p_agora timestamptz default now())
returns table (inicio timestamptz, fim timestamptz, indice integer, total integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_inicio timestamptz;
  v_fim timestamptz;
begin
  select p.period_start, p.period_end into v_inicio, v_fim
    from public.subscription_payments p
   where p.user_id = p_user_id and p.is_test = p_is_test and p.status = 'pago'
     and p.period_start is not null and p.period_end > p.period_start and p.period_start <= p_agora
   order by p.period_start desc
   limit 1;
  if v_inicio is null then
    select coalesce(s.started_at, s.next_payment_date - make_interval(secs => 2592000)), s.next_payment_date
      into v_inicio, v_fim
      from public.subscriptions s
     where s.user_id = p_user_id and s.tier = 'battlepass' and s.is_test = p_is_test
       and s.status in ('authorized', 'cancelled') and s.next_payment_date is not null
     order by s.next_payment_date desc
     limit 1;
  end if;
  if v_inicio is null or v_fim is null or v_fim <= v_inicio then
    return;
  end if;
  return query select * from public.analise_live_janela_de(v_inicio, v_fim, p_agora);
end;
$$;

-- 4. O pedido. A pessoa vem da sessão (o servidor passa o id de quem está logado); o banco confere o Battlepass ativo,
--    que a partida é dela (ranked importada em minhas_partidas ou lobby do site em match_players), o pedido na fila e a
--    janela já usada, nessa ordem. Uma trava por pessoa: dois toques ao mesmo tempo não passam juntos pelas conferências;
--    os índices únicos seguram de qualquer jeito. Devolve {resultado, id, janela_fim}.
create or replace function public.analise_live_pedir(
  p_user_id uuid, p_dota_match_id bigint, p_nota text, p_rank_tier smallint, p_is_test boolean
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nota text := nullif(btrim(regexp_replace(coalesce(p_nota, ''), '\s+', ' ', 'g')), '');
  v_fonte text;
  v_heroi integer;
  v_vitoria boolean;
  v_janela record;
  v_id uuid;
  v_indice text;
begin
  if p_user_id is null or p_dota_match_id is null or p_dota_match_id <= 0 or p_is_test is null
     or char_length(coalesce(v_nota, '')) > 140 then
    return jsonb_build_object('resultado', 'invalido');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('analise_live:' || p_user_id::text, 0));
  if not public.battlepass_ativo(p_user_id, p_is_test) then
    return jsonb_build_object('resultado', 'sem_battlepass');
  end if;
  select m.hero_id, m.vitoria into v_heroi, v_vitoria
    from public.minhas_partidas m
   where m.user_id = p_user_id and m.dota_match_id = p_dota_match_id;
  if found then
    v_fonte := 'ranked';
  else
    select mp.hero_id, mp.is_winner into v_heroi, v_vitoria
      from public.match_players mp
      join public.match_details md on md.match_id = mp.match_id
     where mp.user_id = p_user_id and md.dota_match_id = p_dota_match_id::text
     limit 1;
    if found then
      v_fonte := 'liga';
    end if;
  end if;
  if v_fonte is null then
    return jsonb_build_object('resultado', 'partida_alheia');
  end if;
  if exists (select 1 from public.analise_live_pedidos
              where user_id = p_user_id and is_test = p_is_test and status = 'na_fila') then
    return jsonb_build_object('resultado', 'pedido_aberto');
  end if;
  select * into v_janela from public.analise_live_janela(p_user_id, p_is_test, now());
  if v_janela.inicio is null then
    return jsonb_build_object('resultado', 'sem_battlepass');
  end if;
  if exists (select 1 from public.analise_live_pedidos
              where user_id = p_user_id and is_test = p_is_test and status = 'analisada'
                and periodo_inicio = v_janela.inicio) then
    return jsonb_build_object('resultado', 'periodo_usado', 'janela_fim', v_janela.fim);
  end if;
  begin
    insert into public.analise_live_pedidos (
      user_id, dota_match_id, fonte, heroi_id, vitoria, rank_tier, nota, periodo_inicio, periodo_fim, is_test)
    values (
      p_user_id, p_dota_match_id, v_fonte, v_heroi, v_vitoria,
      case when p_rank_tier between 10 and 89 then p_rank_tier end,
      v_nota, v_janela.inicio, v_janela.fim, p_is_test)
    returning id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_indice = constraint_name;
    return jsonb_build_object('resultado', case when v_indice = 'analise_live_um_aberto' then 'pedido_aberto' else 'periodo_usado' end);
  end;
  return jsonb_build_object('resultado', 'ok', 'id', v_id, 'janela_fim', v_janela.fim);
end;
$$;

-- 5. A decisão do PPA: da fila para "analisada" (o link do VOD é opcional e pode chegar depois, quando o VOD existir)
--    ou para "recusada" (com o motivo, numa linha). Recusada e analisada não voltam atrás; a analisada só troca o link.
--    Devolve ok, nao_achado, estado (mudança que não vale) ou invalido.
create or replace function public.analise_live_decidir(
  p_id uuid, p_status text, p_vod_url text, p_motivo text, p_admin_id uuid
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.analise_live_pedidos%rowtype;
  v_vod text := nullif(btrim(coalesce(p_vod_url, '')), '');
  v_motivo text := nullif(btrim(regexp_replace(coalesce(p_motivo, ''), '\s+', ' ', 'g')), '');
begin
  if p_id is null or p_status is null or p_status not in ('analisada', 'recusada') then
    return 'invalido';
  end if;
  select * into v from public.analise_live_pedidos where id = p_id for update;
  if not found then
    return 'nao_achado';
  end if;
  if p_status = 'recusada' then
    if v.status <> 'na_fila' then
      return 'estado';
    end if;
    if v_motivo is null or char_length(v_motivo) > 140 then
      return 'invalido';
    end if;
    update public.analise_live_pedidos
       set status = 'recusada', motivo = v_motivo, decidido_em = now(), decidido_por = p_admin_id
     where id = p_id;
    return 'ok';
  end if;
  if v.status = 'recusada' then
    return 'estado';
  end if;
  if v_vod is not null and (char_length(v_vod) > 500 or v_vod !~* '^https://\S+$') then
    return 'invalido';
  end if;
  update public.analise_live_pedidos
     set status = 'analisada', vod_url = v_vod, decidido_em = coalesce(decidido_em, now()),
         decidido_por = coalesce(decidido_por, p_admin_id)
   where id = p_id;
  return 'ok';
end;
$$;

-- 6. Só o servidor (service role) chama.
revoke all on function public.analise_live_janela_de(timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.analise_live_janela(uuid, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.analise_live_pedir(uuid, bigint, text, smallint, boolean) from public, anon, authenticated;
revoke all on function public.analise_live_decidir(uuid, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.analise_live_janela_de(timestamptz, timestamptz, timestamptz) to service_role;
grant execute on function public.analise_live_janela(uuid, boolean, timestamptz) to service_role;
grant execute on function public.analise_live_pedir(uuid, bigint, text, smallint, boolean) to service_role;
grant execute on function public.analise_live_decidir(uuid, text, text, text, uuid) to service_role;
