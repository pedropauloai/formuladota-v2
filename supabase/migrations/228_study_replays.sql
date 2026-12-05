-- Study (Fatia 4): a biblioteca curada de replays de alto nível — uma linha
-- por partida, por herói e por posição. O curador (scripts/study/curar)
-- escolhe a partida, guarda o JSON no bucket ranked-partidas e copia a
-- reprodução do STRATZ para o bucket stratz-reproducao.
--
-- Número: 228 é o próximo livre depois da 227 (ranked_partidas). Conferir
-- `ls supabase/migrations` na aplicação e renumerar se 228 já existir.
--
-- Níveis: 'pendente' = descoberta, esperando o parse da OpenDota;
-- 'basico' = parse pronto (mapa 2D com mortes/wards/objetivos), sem os
-- heróis andando; 'completo' = parse + replay STRATZ copiado. Só
-- 'completo' e 'basico' viram link no Relatório; 'pendente' nunca aparece.
-- A fila (pendente/basico) é o estado do curador: nada de segunda tabela.
--
-- RLS: leitura pública, como o placar público — o viewer da página de
-- replay é público e o replayUrlFor lê com o cliente anônimo. Escrita só
-- service role: nenhuma policy de insert/update/delete.

create table if not exists public.study_replays (
  dota_match_id bigint primary key,
  hero_id integer not null,
  position integer not null check (position between 1 and 5),
  funcao text not null check (funcao in ('core', 'suporte')),
  patch integer not null,
  nivel text not null check (nivel in ('pendente', 'completo', 'basico')),
  fonte text not null check (fonte in ('opendota_public', 'pro')) default 'opendota_public',
  venceu boolean not null,
  gpm integer,
  duracao_s integer not null,
  heroi_index integer not null check (heroi_index between 0 and 9),
  inicio timestamptz not null,
  stratz_path text,
  stratz_fetched_at timestamptz,
  stratz_attempts integer not null default 0,
  stratz_last_error text,
  stratz_checked_at timestamptz,
  stratz_gave_up_at timestamptz,
  curado_em timestamptz not null default now()
);

create index if not exists study_replays_hero_position_idx
  on public.study_replays (hero_id, position, nivel);
create index if not exists study_replays_fila_idx
  on public.study_replays (nivel, curado_em);

alter table public.study_replays enable row level security;

drop policy if exists "study_replays leitura publica" on public.study_replays;
create policy "study_replays leitura publica"
  on public.study_replays for select using (true);
