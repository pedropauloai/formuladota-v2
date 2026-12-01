-- 217_reproducao_stratz.sql: a reprodução das partidas com a galera no STRATZ (a posição de cada herói a
-- cada segundo em que ele se mexe, mortes, abates, runas, buybacks, wards, Roshan, prédios, IMP e
-- patrimônio por minuto, resultado das rotas e chance de vitória), que o STRATZ apaga entre 30 e 35 dias
-- depois da partida. O cron do site busca uma partida por rodada (src/lib/dota/stratz-replay-server.ts)
-- e guarda a resposta em gzip no bucket privado stratz-reproducao: uns 130 KB por partida, que somariam
-- centenas de MB por ano no banco grátis de 500 MB. Esta tabela fica só com o estado de cada partida e
-- o resumo do que foi guardado. Leitura pública como party_match_raw; só o servidor (service role) grava
-- a tabela e lê ou grava os arquivos. Só cria coisas novas. Teste: scripts/seguranca/reproducao-stratz.sql.

create table if not exists public.party_match_stratz (
  dota_match_id bigint primary key check (dota_match_id > 0),
  -- Idas ao STRATZ por esta partida, deram certo ou não: a espera até a próxima cresce a cada ida.
  attempts smallint not null default 0 check (attempts >= 0),
  checked_at timestamptz,
  -- O motivo da última ida sem a reprodução ou da desistência (curto, escrito pelo próprio site).
  last_error text check (last_error is null or char_length(last_error) <= 300),
  -- Guardada: o arquivo <dota_match_id>.json.gz no bucket stratz-reproducao.
  fetched_at timestamptz,
  storage_path text,
  gzip_bytes integer check (gzip_bytes is null or gzip_bytes > 0),
  json_bytes integer check (json_bytes is null or json_bytes > 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds > 0),
  -- Resumo: posições de cada jogador no arquivo, [{"player_slot": 0, "hero_id": 34, "positions": 1054}, ...].
  positions jsonb check (positions is null or jsonb_typeof(positions) = 'array'),
  positions_total integer check (positions_total is null or positions_total >= 0),
  -- Desistiu (tentativas esgotadas ou partida fora da janela do STRATZ); o motivo fica em last_error.
  gave_up_at timestamptz,
  created_at timestamptz not null default now(),
  constraint party_match_stratz_guardada check (
    (fetched_at is null) = (storage_path is null)
    and (
      storage_path is null
      or (
        storage_path = dota_match_id::text || '.json.gz'
        and gzip_bytes is not null and json_bytes is not null and duration_seconds is not null
        and positions is not null and positions_total is not null
      )
    )
  ),
  constraint party_match_stratz_guardada_ou_desistiu check (fetched_at is null or gave_up_at is null)
);

alter table public.party_match_stratz enable row level security;
revoke all on public.party_match_stratz from anon, authenticated;
grant select on public.party_match_stratz to anon, authenticated;
grant select, insert, update, delete on public.party_match_stratz to service_role;

drop policy if exists party_match_stratz_leitura_publica on public.party_match_stratz;
create policy party_match_stratz_leitura_publica on public.party_match_stratz
  for select to anon, authenticated
  using (true);

-- Bucket privado e sem política em storage.objects: só a service role (que ignora RLS) lê e grava.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stratz-reproducao', 'stratz-reproducao', false, 5242880, array['application/gzip'])
on conflict (id) do nothing;
