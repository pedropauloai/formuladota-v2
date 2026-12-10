-- Integration fixture. Run only in a disposable database after migration 330.
begin;
do $$
begin
  if exists (select 1 from public.dota_meta_7000_matches)
      or exists (select 1 from public.dota_meta_cache where key = 'meta_7000_opendota_v1') then
    raise exception 'run in an empty test database';
  end if;
end;
$$;
create temporary table test_picks as
select jsonb_agg(jsonb_build_array(i, i<=5) order by i) as picks
from generate_series(1,10) i;
insert into public.dota_meta_cache(key,data,refreshed_at)
select 'meta_7000_opendota_v1',
  jsonb_build_object('matches', jsonb_build_array(
    jsonb_build_object('id','1','start',100,'mmr',8200,'picks',picks,'positions', array[1,2,3,4,5,1,2,3,4,5])
  )), '2026-12-08T00:00:00Z' from test_picks;
select public.dota_meta_7000_import(null);
select public.dota_meta_7000_import(null);
insert into public.dota_meta_7000_matches(match_id,start_epoch,lobby_mmr,picks)
select (i+1)::text,120+i,7100,picks from generate_series(1,25000) i cross join test_picks;
insert into public.dota_meta_7000_matches(match_id,start_epoch,lobby_mmr,picks)
select '25002',99,7200,picks from test_picks;
select public.dota_meta_7000_set_roles('[{"id":"2","positions":[1,2,3,4,5,1,2,3,4,5],"attempted":200}]'::jsonb);
select public.dota_meta_7000_set_roles('[{"id":"2","positions":null,"attempted":201}]'::jsonb);
do $$
declare
  j jsonb := public.dota_meta_7000_summary(100,26000);
begin
  if (j->>'total')::int is distinct from 25001 then raise exception 'current patch count'; end if;
  if (j->>'withPositions')::int is distinct from 2 then raise exception 'position count'; end if;
  if (j->>'mmrMin')::int is distinct from 7100 or (j->>'mmrMax')::int is distinct from 8200 then raise exception 'MMR range'; end if;
  if (j#>>'{rows,0,picks}')::int is distinct from 25001 then raise exception 'all picks'; end if;
  if (j#>>'{byPosition,0,0,wins}')::int is distinct from 2 then raise exception 'role wins'; end if;
  if jsonb_array_length(j->'byPosition') is distinct from 5 then raise exception 'position lists'; end if;
  j := public.dota_meta_7000_summary(30000,31000);
  if j->>'total' is distinct from '0' or j->'rows' is distinct from '[]'::jsonb then raise exception 'empty patch'; end if;
  if has_table_privilege('anon','public.dota_meta_7000_matches','SELECT') or
     has_function_privilege('authenticated','public.dota_meta_7000_summary(bigint,bigint)','EXECUTE') or
     not has_table_privilege('service_role','public.dota_meta_7000_matches','INSERT') then raise exception 'access control'; end if;
end;
$$;
rollback;
