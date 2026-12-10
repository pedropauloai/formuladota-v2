begin;

do $$
declare
  picks constant jsonb := '[[1,true],[2,true],[3,true],[4,true],[5,true],[6,false],[7,false],[8,false],[9,false],[10,false]]';
  detail constant jsonb := '{"2":{"skills":[123],"purchases":[{"itemId":3,"minute":1}],"items":[3]}}';
  result jsonb;
begin
  insert into public.dota_meta_7000_matches(match_id,start_epoch,lobby_mmr,picks,positions,build_details)
  select (990000000000000+i)::text, 4102444800-i, 7100, picks,
    case when i=50 then array[2,1,3,4,5,1,2,3,4,5]::smallint[]
         else array[1,2,3,4,5,1,2,3,4,5]::smallint[] end,
    case when i=22 then detail end
  from generate_series(1,51) i;

  result := public.dota_meta_7000_hero_history(2,2,4102444750,4102444800,1);
  if (result->>'total')::int <> 49 or (result->>'detailed')::int <> 1
     or jsonb_array_length(result->'matches') <> 20
     or result#>>'{matches,0,id}' <> '990000000000001'
     or result#>'{matches,0,details}' is distinct from 'null'::jsonb
     or result#>>'{example,id}' <> '990000000000022' then
    raise exception 'página inicial ou build de exemplo incorreta';
  end if;
  result := public.dota_meta_7000_hero_history(2,2,4102444750,4102444800,2);
  if result#>>'{matches,0,id}' <> '990000000000021' or
     result#>>'{matches,1,details,skills,0}' <> '123' then
     raise exception 'dados na segunda página incorretos';
  end if;
  result := public.dota_meta_7000_hero_history(2,2,4102444750,4102444800,2147483647);
  if (result->>'page')::int <> 3 or jsonb_array_length(result->'matches') <> 9
     or result#>>'{matches,8,id}' <> '990000000000049' then
     raise exception 'última página ou ajuste de página incorreto';
  end if;
  if has_function_privilege('anon','public.dota_meta_7000_hero_history(integer,integer,bigint,bigint,integer)','execute') then
    raise exception 'histórico interno exposto ao anon';
  end if;
end $$;
rollback;
