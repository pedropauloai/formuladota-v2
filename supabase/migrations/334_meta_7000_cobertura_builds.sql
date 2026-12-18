-- Mantém o índice v2 para que a versão anterior do Worker ainda possa operar.
-- A v3 revisita somente a janela já usada pelo enriquecimento, sem mexer no arquivo.
alter table public.dota_meta_7000_matches
  add column if not exists build_attempt_count smallint not null default 0
  check (build_attempt_count between 0 and 4);
create index if not exists dota_meta_7000_build_v3_pending_idx
  on public.dota_meta_7000_matches(build_attempted nulls first, start_epoch desc)
  where positions is not null and build_detail_version < 3 and build_attempt_count < 4;
