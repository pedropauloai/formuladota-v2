-- 240_conduta_liga.sql: a conduta da liga grátis (spec em docs/conduta/spec.md). Denúncia depois da partida,
-- evidência automática do cron das partidas, punição em degraus com tolerância e um extrato auditável. Tudo
-- separado do behavior_status do perfil, que bloqueia o site inteiro: aqui a punição vale só para a liga.
-- Escrita só pelas funções abaixo (a denúncia pelo jogador; o resto pela chave de serviço). Teste:
-- scripts/seguranca/conduta.sql.

-- 1. Configuração (uma linha), a escada de degraus e a lista de palavras do chat.
create table if not exists public.conduta_config (
  id smallint primary key default 1 check (id = 1),
  janela_degraus_dias int not null default 180 check (janela_degraus_dias between 1 and 3650),
  tolerancia_dias int not null default 30 check (tolerancia_dias between 0 and 365),
  tolerancia_abandono_clicado boolean not null default false,
  desconexao_minima_segundos int not null default 120 check (desconexao_minima_segundos between 1 and 3600),
  venda_itens_minima int not null default 3000 check (venda_itens_minima between 1 and 1000000),
  denuncia_janela_horas int not null default 72 check (denuncia_janela_horas between 1 and 720),
  baixa_prioridade_teto_dias int default 7 check (baixa_prioridade_teto_dias is null or baixa_prioridade_teto_dias between 1 and 365),
  aviso_fila_minimo int not null default 6 check (aviso_fila_minimo between 2 and 9),
  aviso_fila_total int not null default 10 check (aviso_fila_total between 2 and 10),
  aviso_fila_intervalo_minutos int not null default 30 check (aviso_fila_intervalo_minutos between 1 and 1440),
  aviso_fila_canal_id text check (aviso_fila_canal_id is null or aviso_fila_canal_id ~ '^[0-9]{5,25}$'),
  -- Partida que terminou antes de a conduta existir nunca é avaliada.
  avaliar_desde timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.profiles(id) on delete set null,
  constraint conduta_config_aviso check (aviso_fila_minimo < aviso_fila_total)
);
insert into public.conduta_config (id) values (1) on conflict (id) do nothing;

create table if not exists public.conduta_degraus (
  degrau smallint primary key check (degrau between 1 and 10),
  punicao text not null check (punicao in ('aviso', 'baixa_prioridade', 'suspensao', 'banimento')),
  partidas int check (partidas between 1 and 100),
  dias int check (dias between 1 and 3650),
  constraint conduta_degraus_campos check (
    (punicao = 'baixa_prioridade' and partidas is not null and dias is null)
    or (punicao = 'suspensao' and dias is not null and partidas is null)
    or (punicao in ('aviso', 'banimento') and partidas is null and dias is null)
  )
);
insert into public.conduta_degraus (degrau, punicao, partidas, dias) values
  (1, 'aviso', null, null),
  (2, 'baixa_prioridade', 3, null),
  (3, 'suspensao', null, 7),
  (4, 'banimento', null, null)
on conflict (degrau) do nothing;

-- O termo é gravado já normalizado (minúsculo, sem acento, letras e números separados por um espaço).
create table if not exists public.conduta_palavras (
  termo text primary key check (termo ~ '^[a-z0-9]+( [a-z0-9]+)*$' and length(termo) between 2 and 60),
  criada_em timestamptz not null default now(),
  criada_por uuid references public.profiles(id) on delete set null
);
insert into public.conduta_palavras (termo) values
  ('lixo'), ('inutil'), ('burro'), ('retardado'), ('mongol'), ('mongoloide'), ('otario'), ('idiota'), ('imbecil'),
  ('vagabundo'), ('filho da puta'), ('fdp'), ('arrombado'), ('corno'), ('desgracado'), ('vai se fuder'), ('vai se foder'),
  ('vai tomar no cu'), ('vsf'), ('vtnc'), ('tnc'), ('pnc'), ('cuzao'), ('viado'), ('bicha'), ('baitola'), ('crioulo'),
  ('tiziu'), ('aleijado'), ('autista'), ('se mata'), ('kys'), ('seu merda')
on conflict (termo) do nothing;

-- 2. Extrato: uma linha por punição, nunca apagada; a revogação fica marcada na própria linha.
create table if not exists public.conduta_extrato (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  -- A Steam de quando a punição saiu: suspensão e banimento seguem a Steam, mesmo numa conta nova.
  steam_id_64 text,
  criado_em timestamptz not null default now(),
  motivo text not null check (motivo in ('abandono', 'afk', 'destruir_item', 'entregar', 'comunicacao_toxica', 'atrapalhar', 'desconexao')),
  punicao text not null check (punicao in ('aviso', 'baixa_prioridade', 'suspensao', 'banimento')),
  degrau smallint,
  tolerancia boolean not null default false,
  partidas int check (partidas is null or partidas > 0),
  cumpridas int not null default 0 check (cumpridas >= 0),
  dias int check (dias is null or dias > 0),
  ate timestamptz,
  lobby_id uuid references public.lobbies(id) on delete set null,
  dota_match_id text,
  origem text not null check (origem in ('automatica', 'admin')),
  fonte text not null check (fonte in ('saida_valve', 'desconexao', 'chat', 'venda_itens', 'admin')),
  detalhe jsonb not null default '{}'::jsonb,
  observacao text check (observacao is null or length(observacao) <= 500),
  decidido_por uuid references public.profiles(id) on delete set null,
  revogado_em timestamptz,
  revogado_por uuid references public.profiles(id) on delete set null,
  revogado_motivo text check (revogado_motivo is null or length(revogado_motivo) <= 500),
  constraint conduta_extrato_tolerancia check (not tolerancia or (punicao = 'aviso' and degrau is null)),
  constraint conduta_extrato_baixa check ((punicao = 'baixa_prioridade') = (partidas is not null)),
  constraint conduta_extrato_suspensao check (punicao <> 'suspensao' or (dias is not null and ate is not null)),
  constraint conduta_extrato_cumpridas check (partidas is null or cumpridas <= partidas)
);
create index if not exists idx_conduta_extrato_user on public.conduta_extrato (user_id, criado_em desc);
create index if not exists idx_conduta_extrato_steam on public.conduta_extrato (steam_id_64) where steam_id_64 is not null;
create index if not exists idx_conduta_extrato_lobby on public.conduta_extrato (lobby_id) where lobby_id is not null;
-- No máximo uma punição automática por jogador e partida.
create unique index if not exists uq_conduta_extrato_automatica on public.conduta_extrato (lobby_id, user_id) where origem = 'automatica';

create table if not exists public.conduta_denuncias (
  id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null references public.lobbies(id) on delete cascade,
  denunciante_id uuid not null references public.profiles(id) on delete cascade,
  denunciado_id uuid not null references public.profiles(id) on delete cascade,
  motivo text not null check (motivo in ('abandono', 'afk', 'destruir_item', 'entregar', 'comunicacao_toxica', 'atrapalhar')),
  texto text not null default '' check (length(texto) <= 500),
  criada_em timestamptz not null default now(),
  status text not null default 'pendente' check (status in ('pendente', 'aplicada', 'descartada')),
  decidida_em timestamptz,
  decidida_por uuid references public.profiles(id) on delete set null,
  extrato_id uuid references public.conduta_extrato(id) on delete set null,
  constraint conduta_denuncias_par unique (lobby_id, denunciante_id, denunciado_id),
  constraint conduta_denuncias_outro check (denunciante_id <> denunciado_id)
);
create index if not exists idx_conduta_denuncias_pendentes on public.conduta_denuncias (lobby_id, denunciado_id) where status = 'pendente';
create index if not exists idx_conduta_denuncias_denunciante on public.conduta_denuncias (denunciante_id);
create index if not exists idx_conduta_denuncias_denunciado on public.conduta_denuncias (denunciado_id);

create table if not exists public.conduta_evidencias (
  id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null references public.lobbies(id) on delete cascade,
  match_id uuid references public.matches(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tipo text not null check (tipo in ('saida_valve', 'desconexao', 'chat', 'venda_itens')),
  motivo text not null check (motivo in ('abandono', 'afk', 'destruir_item', 'entregar', 'comunicacao_toxica', 'atrapalhar', 'desconexao')),
  automatica boolean not null,
  detalhe jsonb not null default '{}'::jsonb,
  criada_em timestamptz not null default now(),
  status text not null default 'pendente' check (status in ('pendente', 'aplicada', 'descartada')),
  decidida_em timestamptz,
  decidida_por uuid references public.profiles(id) on delete set null,
  extrato_id uuid references public.conduta_extrato(id) on delete set null,
  constraint conduta_evidencias_unica unique (lobby_id, user_id, tipo)
);
create index if not exists idx_conduta_evidencias_pendentes on public.conduta_evidencias (lobby_id, user_id) where status = 'pendente';
create index if not exists idx_conduta_evidencias_user on public.conduta_evidencias (user_id);
create index if not exists idx_conduta_evidencias_match on public.conduta_evidencias (match_id) where match_id is not null;

-- Registro das partidas avaliadas: rodar o cron de novo não pune de novo.
create table if not exists public.conduta_partidas (
  lobby_id uuid primary key references public.lobbies(id) on delete cascade,
  match_id uuid references public.matches(id) on delete set null,
  dota_match_id text,
  is_test boolean not null default false,
  avaliada_em timestamptz not null default now(),
  resumo jsonb not null default '{}'::jsonb
);
create index if not exists idx_conduta_partidas_match on public.conduta_partidas (match_id) where match_id is not null;
create index if not exists idx_conduta_extrato_decidido on public.conduta_extrato (decidido_por) where decidido_por is not null;
create index if not exists idx_conduta_extrato_revogado on public.conduta_extrato (revogado_por) where revogado_por is not null;
create index if not exists idx_conduta_denuncias_extrato on public.conduta_denuncias (extrato_id) where extrato_id is not null;
create index if not exists idx_conduta_denuncias_decidida on public.conduta_denuncias (decidida_por) where decidida_por is not null;
create index if not exists idx_conduta_evidencias_extrato on public.conduta_evidencias (extrato_id) where extrato_id is not null;
create index if not exists idx_conduta_evidencias_decidida on public.conduta_evidencias (decidida_por) where decidida_por is not null;

-- 3. RLS: o jogador lê o próprio extrato e as próprias denúncias; o admin lê tudo; ninguém escreve pela API.
alter table public.conduta_config enable row level security;
alter table public.conduta_degraus enable row level security;
alter table public.conduta_palavras enable row level security;
alter table public.conduta_extrato enable row level security;
alter table public.conduta_denuncias enable row level security;
alter table public.conduta_evidencias enable row level security;
alter table public.conduta_partidas enable row level security;

revoke all on public.conduta_config, public.conduta_degraus, public.conduta_palavras, public.conduta_extrato,
  public.conduta_denuncias, public.conduta_evidencias, public.conduta_partidas from anon, authenticated;
grant select on public.conduta_config, public.conduta_degraus, public.conduta_palavras, public.conduta_extrato,
  public.conduta_denuncias, public.conduta_evidencias, public.conduta_partidas to authenticated;

drop policy if exists conduta_extrato_ler on public.conduta_extrato;
create policy conduta_extrato_ler on public.conduta_extrato for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- O denunciado nunca lê a denúncia: só quem denunciou e o admin.
drop policy if exists conduta_denuncias_ler on public.conduta_denuncias;
create policy conduta_denuncias_ler on public.conduta_denuncias for select to authenticated
  using (denunciante_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists conduta_evidencias_ler on public.conduta_evidencias;
create policy conduta_evidencias_ler on public.conduta_evidencias for select to authenticated using ((select public.is_admin()));
drop policy if exists conduta_partidas_ler on public.conduta_partidas;
create policy conduta_partidas_ler on public.conduta_partidas for select to authenticated using ((select public.is_admin()));
drop policy if exists conduta_config_ler on public.conduta_config;
create policy conduta_config_ler on public.conduta_config for select to authenticated using ((select public.is_admin()));
drop policy if exists conduta_degraus_ler on public.conduta_degraus;
create policy conduta_degraus_ler on public.conduta_degraus for select to authenticated using ((select public.is_admin()));
drop policy if exists conduta_palavras_ler on public.conduta_palavras;
create policy conduta_palavras_ler on public.conduta_palavras for select to authenticated using ((select public.is_admin()));

-- 4. Situação na liga (a mesma definição do src/lib/conduta/situacao.ts). Internas: sem acesso pela API.
create or replace function public._conduta_bloqueado(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conduta_extrato e
    where e.revogado_em is null
      and (e.punicao = 'banimento' or (e.punicao = 'suspensao' and e.ate > now()))
      and (
        e.user_id = p_user
        or (e.steam_id_64 is not null and e.steam_id_64 = (select sl.steam_id_64 from public.steam_links sl where sl.user_id = p_user))
      )
  );
$$;

create or replace function public._conduta_baixa_prioridade(p_user uuid)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(e.partidas - e.cumpridas), 0)::int
  from public.conduta_extrato e
  where e.revogado_em is null
    and e.punicao = 'baixa_prioridade'
    and e.cumpridas < e.partidas
    and (e.ate is null or e.ate > now())
    and (
      e.user_id = p_user
      or (e.steam_id_64 is not null and e.steam_id_64 = (select sl.steam_id_64 from public.steam_links sl where sl.user_id = p_user))
    );
$$;

-- Punições que sobem a escada agora (a contagem do degraus.ts): a gravação confere com o que o servidor leu.
create or replace function public._conduta_contagem(p_user uuid, p_janela_dias int)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from public.conduta_extrato e
  where e.user_id = p_user
    and e.revogado_em is null
    and not e.tolerancia
    and e.degrau is not null
    and e.criado_em >= now() - make_interval(days => p_janela_dias);
$$;

-- Para a policy da fila: só sobre quem chama, para ninguém consultar a situação de outro jogador.
create or replace function public.conduta_eu_bloqueado()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public._conduta_bloqueado((select auth.uid())), false);
$$;

-- Suspenso ou banido sai da fila na hora, com o grupo (a party não se divide).
create or replace function public._conduta_tirar_da_fila(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.match_queue
     set status = 'cancelled'
   where status = 'waiting'
     and (user_id = p_user or party_id in (select pm.party_id from public.party_members pm where pm.user_id = p_user));
$$;

-- 5. Denúncia: só quem jogou a partida da liga (sala formada pela fila e encerrada), dentro da janela, uma por par.
create or replace function public.conduta_denunciar(p_lobby uuid, p_denunciado uuid, p_motivo text, p_texto text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := (select auth.uid());
  v_lobby record;
  v_janela int;
begin
  if v_me is null then return 'nao_autenticado'; end if;
  if p_motivo is null or p_motivo not in ('abandono', 'afk', 'destruir_item', 'entregar', 'comunicacao_toxica', 'atrapalhar') then
    return 'motivo_invalido';
  end if;
  if p_denunciado is null or p_denunciado = v_me then return 'denunciado_invalido'; end if;
  if length(coalesce(p_texto, '')) > 500 then return 'texto_longo'; end if;
  select l.status, coalesce(l.ended_at, l.created_at) as fim into v_lobby from public.lobbies l where l.id = p_lobby;
  if not found or v_lobby.status <> 'completed'
     or not exists (select 1 from public.match_proposals mp where mp.lobby_id = p_lobby and mp.status = 'confirmed') then
    return 'partida_invalida';
  end if;
  select c.denuncia_janela_horas into v_janela from public.conduta_config c where c.id = 1;
  if v_lobby.fim < now() - make_interval(hours => coalesce(v_janela, 72)) then return 'fora_do_prazo'; end if;
  if not exists (select 1 from public.lobby_players lp where lp.lobby_id = p_lobby and lp.user_id = v_me and lp.team in ('radiant', 'dire')) then
    return 'nao_jogou';
  end if;
  if not exists (select 1 from public.lobby_players lp where lp.lobby_id = p_lobby and lp.user_id = p_denunciado and lp.team in ('radiant', 'dire')) then
    return 'denunciado_invalido';
  end if;
  insert into public.conduta_denuncias (lobby_id, denunciante_id, denunciado_id, motivo, texto)
  values (p_lobby, v_me, p_denunciado, p_motivo, coalesce(trim(p_texto), ''))
  on conflict (lobby_id, denunciante_id, denunciado_id) do nothing;
  if not found then return 'ja_denunciou'; end if;
  return 'ok';
end;
$$;

-- O que a tela da partida precisa para o bloco de denúncia: null para quem não jogou ou fora da janela.
create or replace function public.conduta_contexto_denuncia(p_dota_match_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'lobby_id', l.id,
    'ate', coalesce(l.ended_at, l.created_at) + make_interval(hours => c.denuncia_janela_horas),
    'participantes', (select coalesce(jsonb_agg(lp.user_id), '[]'::jsonb) from public.lobby_players lp where lp.lobby_id = l.id and lp.team in ('radiant', 'dire')),
    'minhas', (
      select coalesce(jsonb_agg(jsonb_build_object('denunciado_id', d.denunciado_id, 'motivo', d.motivo)), '[]'::jsonb)
      from public.conduta_denuncias d
      where d.lobby_id = l.id and d.denunciante_id = (select auth.uid())
    )
  )
  from public.lobbies l
  cross join public.conduta_config c
  where c.id = 1
    and l.dota_match_id = p_dota_match_id
    and l.status = 'completed'
    and exists (select 1 from public.match_proposals mp where mp.lobby_id = l.id and mp.status = 'confirmed')
    and exists (select 1 from public.lobby_players lp where lp.lobby_id = l.id and lp.user_id = (select auth.uid()) and lp.team in ('radiant', 'dire'))
    and coalesce(l.ended_at, l.created_at) >= now() - make_interval(hours => c.denuncia_janela_horas)
  limit 1;
$$;

-- 6. Gravação de uma punição (a decisão vem do servidor, que aplicou a escada; aqui se confere e grava).
create or replace function public._conduta_gravar_punicao(
  p_user uuid, p_lobby uuid, p_dota text, p_decisao jsonb, p_origem text, p_fonte text, p_detalhe jsonb,
  p_admin uuid, p_observacao text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cfg record;
  v_degrau record;
  v_punicao text := p_decisao->>'punicao';
  v_nivel smallint := nullif(p_decisao->>'degrau', '')::smallint;
  v_tolerancia boolean := coalesce((p_decisao->>'tolerancia')::boolean, false);
  v_id uuid;
begin
  -- Uma decisão por jogador de cada vez: a contagem lida pelo servidor tem de ser a de agora.
  perform pg_advisory_xact_lock(hashtext('conduta:' || p_user::text));
  select * into v_cfg from public.conduta_config where id = 1;
  if (p_decisao ? 'contagem') and (p_decisao->>'contagem')::int <> public._conduta_contagem(p_user, v_cfg.janela_degraus_dias) then
    raise exception 'conduta_conflito: o histórico de % mudou', p_user using errcode = 'P0001';
  end if;
  if v_tolerancia then
    if v_punicao <> 'aviso' or v_nivel is not null then raise exception 'conduta_decisao_invalida: tolerância só dá aviso'; end if;
  else
    select * into v_degrau from public.conduta_degraus where degrau = v_nivel;
    if not found or v_degrau.punicao <> v_punicao
       or v_degrau.partidas is distinct from nullif(p_decisao->>'partidas', '')::int
       or v_degrau.dias is distinct from nullif(p_decisao->>'dias', '')::int then
      raise exception 'conduta_decisao_invalida: o degrau % não é %', v_nivel, v_punicao;
    end if;
  end if;
  insert into public.conduta_extrato (
    user_id, steam_id_64, motivo, punicao, degrau, tolerancia, partidas, dias, ate, lobby_id, dota_match_id,
    origem, fonte, detalhe, observacao, decidido_por
  ) values (
    p_user, (select sl.steam_id_64 from public.steam_links sl where sl.user_id = p_user), p_decisao->>'motivo', v_punicao,
    v_nivel, v_tolerancia, nullif(p_decisao->>'partidas', '')::int, nullif(p_decisao->>'dias', '')::int,
    nullif(p_decisao->>'ate', '')::timestamptz, p_lobby, p_dota, p_origem, p_fonte, coalesce(p_detalhe, '{}'::jsonb),
    nullif(trim(coalesce(p_observacao, '')), ''), p_admin
  )
  returning id into v_id;
  if v_punicao in ('suspensao', 'banimento') then
    perform public._conduta_tirar_da_fila(p_user);
  end if;
  return v_id;
end;
$$;

-- A avaliação de uma partida pelo cron: registra a partida (uma vez só), as evidências, as punições automáticas e
-- conta a partida de quem a terminou em baixa prioridade.
create or replace function public.conduta_registrar_partida(
  p_lobby uuid, p_match uuid, p_dota text, p_is_test boolean, p_evidencias jsonb, p_punicoes jsonb, p_concluiram uuid[], p_resumo jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inicio timestamptz;
  e jsonb;
  p jsonb;
  v_user uuid;
  v_ext uuid;
begin
  select l.created_at into v_inicio from public.lobbies l where l.id = p_lobby;
  if not found then return 'sala_inexistente'; end if;
  insert into public.conduta_partidas (lobby_id, match_id, dota_match_id, is_test, resumo)
  values (p_lobby, p_match, p_dota, coalesce(p_is_test, false), coalesce(p_resumo, '{}'::jsonb))
  on conflict (lobby_id) do nothing;
  if not found then return 'ja_avaliada'; end if;

  for e in select * from jsonb_array_elements(coalesce(p_evidencias, '[]'::jsonb)) loop
    insert into public.conduta_evidencias (lobby_id, match_id, user_id, tipo, motivo, automatica, detalhe)
    values (p_lobby, p_match, (e->>'user_id')::uuid, e->>'tipo', e->>'motivo', (e->>'automatica')::boolean, coalesce(e->'detalhe', '{}'::jsonb))
    on conflict (lobby_id, user_id, tipo) do nothing;
  end loop;

  for p in select * from jsonb_array_elements(coalesce(p_punicoes, '[]'::jsonb)) loop
    v_user := (p->>'user_id')::uuid;
    v_ext := public._conduta_gravar_punicao(v_user, p_lobby, p_dota, p->'decisao', 'automatica', p->>'tipo', coalesce(p->'detalhe', '{}'::jsonb), null, null);
    update public.conduta_evidencias
       set status = 'aplicada', extrato_id = v_ext, decidida_em = now()
     where lobby_id = p_lobby and user_id = v_user and tipo = p->>'tipo';
  end loop;

  -- Baixa prioridade aplicada antes da partida formar: a partida completa conta, a mais antiga primeiro.
  foreach v_user in array coalesce(p_concluiram, '{}'::uuid[]) loop
    update public.conduta_extrato
       set cumpridas = cumpridas + 1
     where id = (
       select x.id from public.conduta_extrato x
       where x.user_id = v_user and x.revogado_em is null and x.punicao = 'baixa_prioridade'
         and x.cumpridas < x.partidas and (x.ate is null or x.ate > now()) and x.criado_em < v_inicio
       order by x.criado_em asc
       limit 1
     );
  end loop;
  return 'ok';
end;
$$;

-- 7. Decisões do admin (a ação do servidor confere o admin antes; aqui só a chave de serviço chama).
create or replace function public.conduta_aplicar_admin(
  p_lobby uuid, p_user uuid, p_decisao jsonb, p_admin uuid, p_observacao text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ext uuid;
  v_detalhe jsonb;
begin
  if p_admin is null or not exists (select 1 from public.profiles where id = p_admin and is_admin) then
    raise exception 'conduta_sem_admin';
  end if;
  select jsonb_build_object(
    'denuncias', (select count(*) from public.conduta_denuncias d where d.lobby_id = p_lobby and d.denunciado_id = p_user and d.status = 'pendente'),
    'evidencias', (select coalesce(jsonb_agg(distinct v.tipo), '[]'::jsonb) from public.conduta_evidencias v where v.lobby_id = p_lobby and v.user_id = p_user and v.status = 'pendente')
  ) into v_detalhe;
  v_ext := public._conduta_gravar_punicao(
    p_user, p_lobby, (select l.dota_match_id from public.lobbies l where l.id = p_lobby), p_decisao, 'admin', 'admin', v_detalhe, p_admin, p_observacao
  );
  update public.conduta_denuncias set status = 'aplicada', extrato_id = v_ext, decidida_em = now(), decidida_por = p_admin
   where lobby_id = p_lobby and denunciado_id = p_user and status = 'pendente';
  update public.conduta_evidencias set status = 'aplicada', extrato_id = v_ext, decidida_em = now(), decidida_por = p_admin
   where lobby_id = p_lobby and user_id = p_user and status = 'pendente';
  return v_ext;
end;
$$;

create or replace function public.conduta_descartar(p_lobby uuid, p_user uuid, p_admin uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_d int;
  v_e int;
begin
  if p_admin is null or not exists (select 1 from public.profiles where id = p_admin and is_admin) then
    raise exception 'conduta_sem_admin';
  end if;
  update public.conduta_denuncias set status = 'descartada', decidida_em = now(), decidida_por = p_admin
   where lobby_id = p_lobby and denunciado_id = p_user and status = 'pendente';
  get diagnostics v_d = row_count;
  update public.conduta_evidencias set status = 'descartada', decidida_em = now(), decidida_por = p_admin
   where lobby_id = p_lobby and user_id = p_user and status = 'pendente';
  get diagnostics v_e = row_count;
  return v_d + v_e;
end;
$$;

create or replace function public.conduta_revogar(p_extrato uuid, p_admin uuid, p_motivo text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_admin is null or not exists (select 1 from public.profiles where id = p_admin and is_admin) then
    raise exception 'conduta_sem_admin';
  end if;
  update public.conduta_extrato
     set revogado_em = now(), revogado_por = p_admin, revogado_motivo = left(nullif(trim(coalesce(p_motivo, '')), ''), 500)
   where id = p_extrato and revogado_em is null;
  return found;
end;
$$;

-- 8. Quem executa o quê.
revoke all on function public._conduta_bloqueado(uuid) from public, anon, authenticated;
revoke all on function public._conduta_baixa_prioridade(uuid) from public, anon, authenticated;
revoke all on function public._conduta_contagem(uuid, int) from public, anon, authenticated;
revoke all on function public._conduta_tirar_da_fila(uuid) from public, anon, authenticated;
revoke all on function public._conduta_gravar_punicao(uuid, uuid, text, jsonb, text, text, jsonb, uuid, text) from public, anon, authenticated;
revoke all on function public.conduta_registrar_partida(uuid, uuid, text, boolean, jsonb, jsonb, uuid[], jsonb) from public, anon, authenticated;
revoke all on function public.conduta_aplicar_admin(uuid, uuid, jsonb, uuid, text) from public, anon, authenticated;
revoke all on function public.conduta_descartar(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.conduta_revogar(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public._conduta_bloqueado(uuid) to service_role;
grant execute on function public._conduta_baixa_prioridade(uuid) to service_role;
grant execute on function public._conduta_contagem(uuid, int) to service_role;
grant execute on function public.conduta_registrar_partida(uuid, uuid, text, boolean, jsonb, jsonb, uuid[], jsonb) to service_role;
grant execute on function public.conduta_aplicar_admin(uuid, uuid, jsonb, uuid, text) to service_role;
grant execute on function public.conduta_descartar(uuid, uuid, uuid) to service_role;
grant execute on function public.conduta_revogar(uuid, uuid, text) to service_role;

revoke all on function public.conduta_eu_bloqueado() from public, anon;
revoke all on function public.conduta_denunciar(uuid, uuid, text, text) from public, anon;
revoke all on function public.conduta_contexto_denuncia(text) from public, anon;
grant execute on function public.conduta_eu_bloqueado() to authenticated;
grant execute on function public.conduta_denunciar(uuid, uuid, text, text) to authenticated;
grant execute on function public.conduta_contexto_denuncia(text) to authenticated;

-- 9. A chave (desligada) e a linha do teste local (lida só com CONDUTA_FLAG_KEY no servidor de desenvolvimento).
insert into public.feature_flags (key, enabled, label) values
  ('conduta_liga', false, 'Conduta da liga: denúncia, punição, chance de vitória e aviso da fila'),
  ('conduta_liga_e2e', false, 'Conduta da liga, linha do teste local (nunca ligar em produção)')
on conflict (key) do nothing;
