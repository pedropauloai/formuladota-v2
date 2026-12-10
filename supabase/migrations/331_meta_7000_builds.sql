-- Detalhes opcionais das partidas verificadas. O MMR, a vitória e as funções
-- continuam vindo somente do arquivo confirmado em 330.
alter table public.dota_meta_7000_matches
  add column if not exists build_details jsonb,
  add column if not exists build_attempted bigint;
create index if not exists dota_meta_7000_build_pending_idx
  on public.dota_meta_7000_matches(build_attempted nulls first, start_epoch desc)
  where positions is not null and build_details is null;
create index if not exists dota_meta_7000_build_heroes_idx
  on public.dota_meta_7000_matches using gin (build_details)
  where build_details is not null;

create or replace function public.dota_meta_7000_hero_build(
  p_hero integer, p_position integer, p_start bigint, p_now bigint
) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(x.entry order by x.started desc), '[]'::jsonb)
  from (
    select m.start_epoch as started, jsonb_build_object(
      'id',m.match_id,'start',m.start_epoch,'mmr',m.lobby_mmr,'win',(h.pick->>1)::boolean,
      'skills',v.details->'skills','purchases',v.details->'purchases','items',v.details->'items'
    ) as entry
    from public.dota_meta_7000_matches m
    cross join lateral jsonb_array_elements(m.picks) with ordinality h(pick, pos)
    cross join lateral (select m.build_details->(p_hero::text) as details) v
    where p_hero > 0 and p_position between 1 and 5 and m.build_details is not null
      and m.start_epoch between p_start and p_now and m.build_details ? (p_hero::text)
      and (h.pick->>0)::int = p_hero and m.positions[h.pos::integer] = p_position
    order by m.start_epoch desc, m.match_id desc limit 40
  ) x;
$$;
revoke execute on function public.dota_meta_7000_hero_build(integer,integer,bigint,bigint) from public, anon, authenticated;
grant execute on function public.dota_meta_7000_hero_build(integer,integer,bigint,bigint) to service_role;
