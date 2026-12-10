-- O histórico é o arquivo confirmado, não apenas o subconjunto com build.
-- A RPC anterior fica intacta para manter a versão anterior do Worker compatível.
create index if not exists dota_meta_7000_picks_role_idx
  on public.dota_meta_7000_matches using gin (picks jsonb_path_ops)
  where positions is not null;

create or replace function public.dota_meta_7000_hero_history(
  p_hero integer, p_position integer, p_start bigint, p_now bigint, p_page integer
) returns jsonb language sql stable set search_path = '' as $$
  with matches as materialized (
    select m.match_id as id, m.start_epoch as start, m.lobby_mmr as mmr,
      (h.pick->>1)::boolean as win, m.build_details->(p_hero::text) as details
    from public.dota_meta_7000_matches m
    cross join lateral jsonb_array_elements(m.picks) with ordinality h(pick, pos)
    where p_hero > 0 and p_position between 1 and 5 and m.positions is not null
      and (m.picks @> jsonb_build_array(jsonb_build_array(p_hero,true))
        or m.picks @> jsonb_build_array(jsonb_build_array(p_hero,false)))
      and m.start_epoch between p_start and p_now
      and (h.pick->>0)::int = p_hero and m.positions[h.pos::integer] = p_position
  ), totals as (
    select count(*)::int as total, count(details)::int as detailed from matches
  ), controls as (
    select total, detailed, greatest(1,(total+19)/20) as pages,
      least(greatest(1,p_page),greatest(1,(total+19)/20)) as page from totals
  ), rows as (
    select m.*, jsonb_build_object('id',id,'start',start,'mmr',mmr,'win',win,
                                    'details',details) as entry
    from matches m
  )
  select jsonb_build_object('total',total,'detailed',detailed,'page',page,'pages',pages,
    'matches',coalesce((
      select jsonb_agg(r.entry order by r.start desc,r.id desc)
      from (
        select * from rows order by start desc,id desc limit 20
        offset (select (c.page-1)::bigint*20 from controls c)
      ) r
    ), '[]'::jsonb),
    'example',(select entry from rows where details is not null order by start desc,id desc limit 1))
  from controls;
$$;
revoke execute on function public.dota_meta_7000_hero_history(integer,integer,bigint,bigint,integer) from public, anon, authenticated;
grant execute on function public.dota_meta_7000_hero_history(integer,integer,bigint,bigint,integer) to service_role;
