-- 215_historico_da_galera_no_perfil.sql: as estatísticas de um jogador nas partidas com a galera, para o
-- histórico do perfil. Devolve só a linha da conta pedida em cada partida (herói, abates, ouro, itens e lado),
-- tirada do placar guardado (party_match_raw, leitura pública): o perfil não baixa a partida inteira.
-- Entrada: [{"partida": <dota_match_id>, "conta": <conta da Steam de 32 bits>}, ...].
-- Teste: scripts/seguranca/historico-do-perfil.sql.

create or replace function public.party_jogador_nas_partidas(p_pares jsonb)
returns table (
  dota_match_id bigint,
  hero_id integer,
  kills integer,
  deaths integer,
  assists integer,
  gold_per_min integer,
  last_hits integer,
  denies integer,
  net_worth integer,
  itens integer[],
  item_neutro integer,
  do_radiant boolean,
  radiant_win boolean,
  start_time bigint
)
language sql
stable
set search_path = public
as $$
  select r.dota_match_id,
         (p->>'hero_id')::integer,
         coalesce((p->>'kills')::integer, 0),
         coalesce((p->>'deaths')::integer, 0),
         coalesce((p->>'assists')::integer, 0),
         coalesce((p->>'gold_per_min')::integer, 0),
         coalesce((p->>'last_hits')::integer, 0),
         coalesce((p->>'denies')::integer, 0),
         coalesce((p->>'net_worth')::integer, (p->>'total_gold')::integer, 0),
         array[
           coalesce((p->>'item_0')::integer, 0), coalesce((p->>'item_1')::integer, 0), coalesce((p->>'item_2')::integer, 0),
           coalesce((p->>'item_3')::integer, 0), coalesce((p->>'item_4')::integer, 0), coalesce((p->>'item_5')::integer, 0)
         ],
         coalesce((p->>'item_neutral')::integer, 0),
         coalesce((p->>'isRadiant')::boolean, (p->>'player_slot')::integer < 128),
         (r.data->>'radiant_win')::boolean,
         (r.data->>'start_time')::bigint
    from jsonb_to_recordset(case when jsonb_typeof(p_pares) = 'array' then p_pares else '[]'::jsonb end)
           as par(partida bigint, conta bigint)
    join public.party_match_raw r on r.dota_match_id = par.partida and r.data is not null
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(r.data->'players') = 'array' then r.data->'players' else '[]'::jsonb end
    ) as p
   where (p->>'account_id')::bigint = par.conta
   limit 200;
$$;

-- Só lê o que o placar já mostra a qualquer visitante.
revoke all on function public.party_jogador_nas_partidas(jsonb) from public;
grant execute on function public.party_jogador_nas_partidas(jsonb) to anon, authenticated, service_role;
