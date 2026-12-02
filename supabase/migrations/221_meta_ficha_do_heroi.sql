-- 221_meta_ficha_do_heroi.sql: a ficha de cada herói no /meta (/meta/[herói]), com a build, os confrontos e as
-- partidas recentes do topo, por faixa de medalha. O dado muda devagar e vem da STRATZ, que às vezes recusa a
-- rede da Cloudflare: o cron do site (tarefa "meta-herois", src/lib/dota/hero-meta/refresh.ts) busca e guarda
-- aqui, e a página só lê. Leitura pública como party_match_stratz (é estatística pública de partidas); só o
-- servidor (service role) grava. Só cria coisas novas. Teste: scripts/seguranca/meta-ficha-do-heroi.sql.

-- A semana da STRATZ (quinta 00:00 UTC até a quarta) de cada herói, função e par de medalhas: a build
-- (kind 'build', função de 1 a 5) e os confrontos (kind 'matchup', função 0, que a STRATZ não separa).
create table if not exists public.dota_hero_week (
  hero_id smallint not null check (hero_id > 0),
  position smallint not null check (position between 0 and 5),
  bracket text not null check (bracket in ('di', 'la', 'ca', 'hg')),
  week_start date not null check (extract(isodow from week_start) = 4),
  kind text not null check (kind in ('build', 'matchup')),
  -- Partidas da semana (o total no minuto 0, não o recorte do minuto 35).
  sample integer not null default 0 check (sample >= 0),
  -- A resposta já cortada (src/lib/dota/hero-meta/stratz-build.ts); null antes da primeira busca ou sem partida.
  data jsonb check (data is null or jsonb_typeof(data) = 'object'),
  -- Semana que acabou e já recebeu a última busca: não busca mais.
  closed boolean not null default false,
  -- Uma visita pediu a combinação (função pouco jogada): entra na frente da fila do cron.
  requested_at timestamptz,
  refreshed_at timestamptz,
  last_attempt_at timestamptz,
  last_error text check (last_error is null or char_length(last_error) <= 300),
  created_at timestamptz not null default now(),
  primary key (hero_id, position, bracket, week_start, kind),
  constraint dota_hero_week_funcao check ((kind = 'matchup') = (position = 0)),
  constraint dota_hero_week_dado_buscado check (data is null or refreshed_at is not null)
);

-- O cron apaga as semanas mais velhas que a janela (4 semanas) e lê a fila pela semana.
create index if not exists dota_hero_week_semana on public.dota_hero_week (week_start);

-- As partidas recentes do topo (guias da STRATZ, Divino e Imortal) de cada herói e função.
create table if not exists public.dota_hero_recent (
  hero_id smallint not null check (hero_id > 0),
  position smallint not null check (position between 1 and 5),
  matches jsonb not null default '[]' check (jsonb_typeof(matches) = 'array'),
  refreshed_at timestamptz,
  last_attempt_at timestamptz,
  last_error text check (last_error is null or char_length(last_error) <= 300),
  created_at timestamptz not null default now(),
  primary key (hero_id, position)
);

alter table public.dota_hero_week enable row level security;
alter table public.dota_hero_recent enable row level security;
revoke all on public.dota_hero_week from anon, authenticated;
revoke all on public.dota_hero_recent from anon, authenticated;
grant select on public.dota_hero_week to anon, authenticated;
grant select on public.dota_hero_recent to anon, authenticated;
grant select, insert, update, delete on public.dota_hero_week to service_role;
grant select, insert, update, delete on public.dota_hero_recent to service_role;

drop policy if exists dota_hero_week_leitura_publica on public.dota_hero_week;
create policy dota_hero_week_leitura_publica on public.dota_hero_week
  for select to anon, authenticated
  using (true);

drop policy if exists dota_hero_recent_leitura_publica on public.dota_hero_recent;
create policy dota_hero_recent_leitura_publica on public.dota_hero_recent
  for select to anon, authenticated
  using (true);

comment on table public.dota_hero_week is
  'Build e confrontos da STRATZ por semana, herói, função e par de medalhas, para a ficha do herói no /meta. Só o cron grava.';
comment on table public.dota_hero_recent is
  'Partidas recentes do topo (guias da STRATZ) por herói e função, para a ficha do herói no /meta. Só o cron grava.';
