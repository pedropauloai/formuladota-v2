-- Guarda cada partida verificada apenas uma vez, sem cortar o histórico por volume ou idade.
-- A página pública continua lendo apenas o resumo leve já existente.
create table if not exists public.dota_meta_7000_matches (
  match_id text primary key check (match_id ~ '^[0-9]{1,15}$'),
  start_epoch bigint not null check (start_epoch > 0),
  lobby_mmr integer not null check (lobby_mmr between 7000 and 8500),
  picks jsonb not null check (jsonb_typeof(picks) = 'array' and jsonb_array_length(picks) = 10),
  positions smallint[] check (cardinality(positions) = 10 and positions <@ array[1,2,3,4,5]::smallint[] and array_position(positions,null) is null),
  roles_attempted bigint check (roles_attempted > 0)
);
create index if not exists dota_meta_7000_start_idx on public.dota_meta_7000_matches (start_epoch);
create index if not exists dota_meta_7000_roles_idx on public.dota_meta_7000_matches (roles_attempted nulls first, start_epoch desc) where positions is null;
alter table public.dota_meta_7000_matches enable row level security;
revoke all on public.dota_meta_7000_matches from public, anon, authenticated;
grant select, insert, update on public.dota_meta_7000_matches to service_role;

-- O cache anterior fica intocado para rollback. Importa apenas se a coleta antiga publicou depois
-- da última importação, para também pegar a última rodada durante a troca de Worker.
create or replace function public.dota_meta_7000_import(p_after timestamptz)
returns timestamptz
language plpgsql
set search_path = ''
as $$
declare
  legacy jsonb;
  stamp timestamptz;
begin
  select c.data->'matches', c.refreshed_at into legacy, stamp
  from public.dota_meta_cache c
  where c.key = 'meta_7000_opendota_v1' and (p_after is null or c.refreshed_at > p_after);
  if not found then return p_after; end if;
  if jsonb_typeof(legacy) = 'array' then
    insert into public.dota_meta_7000_matches(match_id, start_epoch, lobby_mmr, picks, positions, roles_attempted)
    select m.id, m.start, m.mmr, m.picks, m.positions, m."rolesAttempted"
    from jsonb_to_recordset(legacy) as m(id text, start bigint, mmr int, picks jsonb, positions smallint[], "rolesAttempted" bigint)
    on conflict(match_id) do nothing;
  end if;
  return stamp;
end;
$$;

create or replace function public.dota_meta_7000_set_roles(p_updates jsonb)
returns void
language sql
set search_path = ''
as $$
  update public.dota_meta_7000_matches as m
  set positions = u.positions, roles_attempted = u.attempted
  from jsonb_to_recordset(p_updates) as u(id text, positions smallint[], attempted bigint)
  where m.match_id = u.id and m.positions is null
    and (m.roles_attempted is null or m.roles_attempted < u.attempted);
$$;

create or replace function public.dota_meta_7000_summary(p_from bigint, p_until bigint)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with sample as materialized (
    select lobby_mmr, picks, positions from public.dota_meta_7000_matches
    where start_epoch between p_from and p_until
  ), counts as (
    select count(*) as total, min(lobby_mmr) as mmr_min, max(lobby_mmr) as mmr_max,
      count(positions) as with_positions
    from sample
  ), hero_counts as (
    select g.position, (x.pick->>0)::int as id, count(*) as picks,
      count(*) filter (where (x.pick->>1)::boolean) as wins
    from sample s
    cross join lateral jsonb_array_elements(s.picks) with ordinality x(pick, ord)
    cross join lateral (values (0), (s.positions[x.ord::int])) g(position)
    where g.position is not null
    group by 1,2
  ), groups as (
    select h.position, jsonb_agg(
      jsonb_build_object('id',h.id,'picks',h.picks,'wins',h.wins) order by h.picks desc,h.wins desc,h.id
    ) as rows
    from hero_counts h group by 1
  )
  select jsonb_build_object(
    'start',p_from,'total',c.total,'mmrMin',c.mmr_min,'mmrMax',c.mmr_max,'withPositions',c.with_positions,
    'rows',coalesce((select g.rows from groups g where g.position=0),'[]'::jsonb),
    'byPosition',(select jsonb_agg(coalesce(g.rows,'[]'::jsonb) order by n)
      from generate_series(1,5) n left join groups g on g.position=n)
  )
  from counts c;
$$;

revoke execute on function public.dota_meta_7000_import(timestamptz) from public, anon, authenticated;
revoke execute on function public.dota_meta_7000_set_roles(jsonb) from public, anon, authenticated;
revoke execute on function public.dota_meta_7000_summary(bigint,bigint) from public, anon, authenticated;
grant execute on function public.dota_meta_7000_import(timestamptz) to service_role;
grant execute on function public.dota_meta_7000_set_roles(jsonb) to service_role;
grant execute on function public.dota_meta_7000_summary(bigint,bigint) to service_role;
