-- 227_minhas_partidas.sql: Minhas partidas e o Relatório do PPA, o conteúdo do Battlepass (spec:
-- docs/battlepass/analise.md). As ranked dos assinantes importadas da OpenDota (o JSON de cada partida vai em gzip para o
-- bucket privado ranked-partidas: uma partida analisada ocupa uns 141 KB no banco, e o banco grátis tem 500 MB), o
-- resumo da linha de cada dono, o estado da lista de cada pessoa e o relatório guardado por partida.
-- Leitura: cada um lê só as suas linhas; ranked_partidas e o bucket, só o servidor. Escrita: só o servidor (service
-- role), pelo cron do site e pelas ações da página. Só cria coisas novas. Teste: scripts/seguranca/minhas-partidas.sql.

-- 1. O estado de cada ranked importada: uma linha por partida, dividida entre os donos.
create table if not exists public.ranked_partidas (
  dota_match_id bigint primary key check (dota_match_id > 0),
  -- Da lista da OpenDota: a ordem das idas e a janela do replay.
  start_time timestamptz,
  duration_s integer check (duration_s is null or duration_s > 0),
  -- Guardada: o arquivo <dota_match_id>.json.gz no bucket ranked-partidas.
  storage_path text,
  gzip_bytes integer check (gzip_bytes is null or gzip_bytes > 0),
  fetched_at timestamptz,
  -- A resposta guardada já veio com a análise do replay: o cron para de buscar.
  parsed boolean not null default false,
  parse_requested_at timestamptz,
  parse_requests smallint not null default 0 check (parse_requests >= 0),
  -- Última ida à OpenDota por esta partida; null enquanto nunca foi (a primeira ida é na hora).
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint ranked_partidas_guardada check (
    (fetched_at is null) = (storage_path is null)
    and (storage_path is null or (storage_path = dota_match_id::text || '.json.gz' and gzip_bytes is not null))
  ),
  constraint ranked_partidas_analisada_tem_arquivo check (not parsed or storage_path is not null)
);

alter table public.ranked_partidas enable row level security;
revoke all on public.ranked_partidas from anon, authenticated;
grant select, insert, update, delete on public.ranked_partidas to service_role;

-- 2. O vínculo da pessoa com a ranked e o resumo da linha dela (o que a lista e a tendência mostram).
create table if not exists public.minhas_partidas (
  user_id uuid not null references public.profiles(id) on delete cascade,
  dota_match_id bigint not null references public.ranked_partidas(dota_match_id) on delete cascade,
  account_id bigint not null check (account_id > 0 and account_id < 4294967295),
  player_slot smallint not null check (player_slot between 0 and 255),
  hero_id smallint not null check (hero_id >= 0),
  vitoria boolean,
  inicio timestamptz not null,
  duracao_s integer not null check (duracao_s > 0),
  abates smallint not null default 0 check (abates >= 0),
  mortes smallint not null default 0 check (mortes >= 0),
  assistencias smallint not null default 0 check (assistencias >= 0),
  last_hits integer check (last_hits is null or last_hits >= 0),
  gpm integer check (gpm is null or gpm >= 0),
  xpm integer check (xpm is null or xpm >= 0),
  patrimonio integer check (patrimonio is null or patrimonio >= 0),
  -- Da partida inteira: posição de 1 a 5, função e a nota do motor de MMR (0 a 1).
  posicao smallint check (posicao is null or posicao between 1 and 5),
  funcao text check (funcao is null or funcao in ('core', 'suporte')),
  nota real check (nota is null or (nota >= 0 and nota <= 1)),
  analisada boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, dota_match_id)
);

create index if not exists minhas_partidas_por_data on public.minhas_partidas (user_id, inicio desc);
create index if not exists minhas_partidas_por_partida on public.minhas_partidas (dota_match_id);

alter table public.minhas_partidas enable row level security;
revoke all on public.minhas_partidas from anon, authenticated;
grant select on public.minhas_partidas to authenticated;
grant select, insert, update, delete on public.minhas_partidas to service_role;

drop policy if exists minhas_partidas_dono_le on public.minhas_partidas;
create policy minhas_partidas_dono_le on public.minhas_partidas
  for select to authenticated
  using (user_id = (select auth.uid()));

-- 3. A lista de cada pessoa na OpenDota: quando foi pedida, a última que voltou e o último erro.
create table if not exists public.minhas_partidas_conta (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  account_id bigint not null check (account_id > 0 and account_id < 4294967295),
  listed_at timestamptz,
  list_ok_at timestamptz,
  ultimo_erro text check (ultimo_erro is null or char_length(ultimo_erro) <= 300),
  created_at timestamptz not null default now()
);

alter table public.minhas_partidas_conta enable row level security;
revoke all on public.minhas_partidas_conta from anon, authenticated;
grant select on public.minhas_partidas_conta to authenticated;
grant select, insert, update, delete on public.minhas_partidas_conta to service_role;

drop policy if exists minhas_partidas_conta_dono_le on public.minhas_partidas_conta;
create policy minhas_partidas_conta_dono_le on public.minhas_partidas_conta
  for select to authenticated
  using (user_id = (select auth.uid()));

-- 4. O Relatório do PPA guardado por partida (ranked importada ou lobby do site), com a versão das regras. O grátis é
--    um por pessoa.
create table if not exists public.relatorios_partida (
  user_id uuid not null references public.profiles(id) on delete cascade,
  dota_match_id bigint not null check (dota_match_id > 0),
  fonte text not null check (fonte in ('ranked', 'liga')),
  versao smallint not null check (versao > 0),
  completo boolean not null,
  gratis boolean not null default false,
  relatorio jsonb not null check (jsonb_typeof(relatorio) = 'object' and octet_length(relatorio::text) <= 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, dota_match_id)
);

create unique index if not exists relatorios_partida_um_gratis on public.relatorios_partida (user_id) where gratis;

alter table public.relatorios_partida enable row level security;
revoke all on public.relatorios_partida from anon, authenticated;
grant select on public.relatorios_partida to authenticated;
grant select, insert, update, delete on public.relatorios_partida to service_role;

drop policy if exists relatorios_partida_dono_le on public.relatorios_partida;
create policy relatorios_partida_dono_le on public.relatorios_partida
  for select to authenticated
  using (user_id = (select auth.uid()));

drop trigger if exists minhas_partidas_updated_at on public.minhas_partidas;
create trigger minhas_partidas_updated_at before update on public.minhas_partidas
  for each row execute function public.handle_updated_at();
drop trigger if exists relatorios_partida_updated_at on public.relatorios_partida;
create trigger relatorios_partida_updated_at before update on public.relatorios_partida
  for each row execute function public.handle_updated_at();

-- 5. Bucket privado e sem política em storage.objects: só a service role (que ignora RLS) lê e grava.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ranked-partidas', 'ranked-partidas', false, 5242880, array['application/gzip'])
on conflict (id) do nothing;

-- 6. A chave nasce desligada: ligar é decisão do PPA.
insert into public.feature_flags (key, enabled, label)
values ('minhas_partidas', false, 'Minhas partidas e o Relatório do PPA (Battlepass): ligar é decisão do PPA')
on conflict (key) do nothing;
