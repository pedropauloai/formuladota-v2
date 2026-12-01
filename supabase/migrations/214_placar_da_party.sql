-- 214_placar_da_party.sql: cache do OpenDota das partidas com a galera (as que o PPA registra com o ID no
-- painel da fila, party_participacoes), para elas abrirem no placar do site (/partida/historico/<id>)
-- sem linha em matches: lá a partida mexeria no MMR, consumiria ficha e entraria nos feeds e no
-- histórico do perfil. O cron do site grava a resposta de /matches/{id} e pede a análise do replay
-- (src/lib/dota/party-match-cache.ts); a página só lê. Leitura pública como match_details; só o
-- servidor (service role) grava. Teste: scripts/seguranca/placar-da-party.sql.

create table if not exists public.party_match_raw (
  dota_match_id bigint primary key check (dota_match_id > 0),
  -- A resposta inteira de /matches/{id}; null enquanto o OpenDota ainda não tem a partida.
  data jsonb check (data is null or jsonb_typeof(data) = 'object'),
  -- A resposta já veio com a análise do replay (campo version): o cron para de buscar.
  parsed boolean not null default false,
  fetched_at timestamptz,
  parse_requested_at timestamptz,
  parse_requests smallint not null default 0 check (parse_requests >= 0),
  -- Última ida ao OpenDota por esta partida, deu certo ou não: a espera até a próxima dobra a cada ida.
  checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint party_match_raw_analisada_tem_dado check (not parsed or data is not null)
);

alter table public.party_match_raw enable row level security;
revoke all on public.party_match_raw from anon, authenticated;
grant select on public.party_match_raw to anon, authenticated;
grant select, insert, update, delete on public.party_match_raw to service_role;

drop policy if exists party_match_raw_leitura_publica on public.party_match_raw;
create policy party_match_raw_leitura_publica on public.party_match_raw
  for select to anon, authenticated
  using (true);
