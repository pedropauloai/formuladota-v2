-- 241_liga_fila_conduta.sql: a fila da liga obedece à conduta e forma times pela melhor das divisões possíveis
-- (spec em docs/conduta/spec.md, seções "Fila da liga" e "Balanceamento").
-- 1. Suspenso e banido não entram na fila, nem sozinhos (policy) nem pelo grupo (enter_party_queue).
-- 2. Baixa prioridade só forma partida com outros de baixa prioridade; o grupo com alguém nela vai inteiro (Valve).
-- 3. Dos 10 que esperam há mais tempo, a divisão de menor diferença de força pela medalha da Valve, com a party
--    inteira, as 5 funções cobertas e os dois mais fortes em times opostos sempre que der (as 126 divisões).
-- A mesma divisão existe em src/lib/conduta/divisao.ts: o teste de banco e o e2e conferem que as duas escolhem igual.
-- Teste: scripts/seguranca/conduta.sql.

-- 1a. Entrada solo: a policy de antes, mais a conduta.
drop policy if exists queue_insert_self on public.match_queue;
create policy queue_insert_self on public.match_queue
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'waiting'
    and not public.conduta_eu_bloqueado()
    and (
      (not public.quiz_enabled())
      or public.has_accepted_doctrine((select auth.uid()))
      or public.available_match_permissions((select auth.uid())) >= 1
      or coalesce((select p.is_tester from public.profiles p where p.id = (select auth.uid())), false)
    )
  );

-- 1b. Entrada do grupo: a função de antes, com a conduta de cada membro logo depois da doutrina.
create or replace function public.enter_party_queue(p_game_modes text[])
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_me      uuid := auth.uid();
  v_party   uuid;
  v_region  text;
  v_regions int;
  v_modes   text[];
  v_default jsonb := '["safelane","midlane","offlane","support","support_dedicated"]'::jsonb;
  v_cool    record;
  v_gate    record;
  v_bloq    record;
  v_member  record;
  v_lobby   uuid;
  v_roles   jsonb;
  v_spread  int;
begin
  if v_me is null then
    return jsonb_build_object('ok', false, 'error', 'unauth');
  end if;

  select id into v_party from public.parties where leader_id = v_me;
  if v_party is null then
    return jsonb_build_object('ok', false, 'error', 'not_leader');
  end if;

  -- GATE DE DOUTRINA/PERMISSÃO — só com o quiz LIGADO.
  if public.quiz_enabled() then
    select pm.user_id, coalesce(sl.persona, pr.username, 'Um membro') as nome
      into v_gate
    from public.party_members pm
    join public.profiles pr on pr.id = pm.user_id
    left join steam_links sl on sl.user_id = pm.user_id
    where pm.party_id = v_party
      and not public.has_accepted_doctrine(pm.user_id)
      and public.available_match_permissions(pm.user_id) < 1
      and not coalesce(pr.is_tester, false)
    limit 1;
    if v_gate.user_id is not null then
      return jsonb_build_object('ok', false, 'error', 'need_permission',
                                'who', v_gate.nome, 'who_id', v_gate.user_id);
    end if;
  end if;

  -- Conduta da liga: membro suspenso ou banido barra o grupo inteiro (a party não se divide).
  select coalesce(sl.persona, pr.username, 'Um membro') as nome
    into v_bloq
  from public.party_members pm
  join public.profiles pr on pr.id = pm.user_id
  left join steam_links sl on sl.user_id = pm.user_id
  where pm.party_id = v_party
    and public._conduta_bloqueado(pm.user_id)
  limit 1;
  if v_bloq.nome is not null then
    return jsonb_build_object('ok', false, 'error', 'conduta', 'who', v_bloq.nome);
  end if;

  select count(distinct p.region), min(p.region)
    into v_regions, v_region
  from public.party_members pm
  join public.profiles p on p.id = pm.user_id
  where pm.party_id = v_party;
  if v_regions > 1 then
    return jsonb_build_object('ok', false, 'error', 'region_mismatch');
  end if;

  v_modes := case when array_length(p_game_modes, 1) is null
                  then array['all_pick']::text[] else p_game_modes end;

  select (max(public.queue_mmr_for(pm.user_id)) - min(public.queue_mmr_for(pm.user_id)))::int
    into v_spread
  from public.party_members pm
  where pm.party_id = v_party;
  -- Trava de spread de grupo sob feature flag: OFF = modo liquidez (não barra o grupo).
  if public.mmr_range_enabled() and coalesce(v_spread, 0) > 2800 then
    return jsonb_build_object('ok', false, 'error', 'mmr_spread', 'spread', v_spread);
  end if;

  select coalesce(sl.persona, pr.username, 'Um membro') as nome
    into v_cool
  from public.party_members pm
  join public.profiles pr on pr.id = pm.user_id
  left join steam_links sl on sl.user_id = pm.user_id
  where pm.party_id = v_party
    and pr.match_cooldown_until is not null
    and pr.match_cooldown_until > now()
  limit 1;
  if v_cool.nome is not null then
    return jsonb_build_object('ok', false, 'error', 'cooldown', 'who', v_cool.nome);
  end if;

  update public.match_queue mq
    set status = 'cancelled'
  where mq.status = 'waiting'
    and mq.user_id in (select user_id from public.party_members where party_id = v_party);

  for v_member in
    select user_id, roles from public.party_members where party_id = v_party
  loop
    v_roles := case when jsonb_array_length(coalesce(v_member.roles, '[]'::jsonb)) > 0
                    then v_member.roles else v_default end;
    insert into public.match_queue
      (user_id, party_id, roles, game_mode, game_modes, region, status, last_heartbeat)
    values
      (v_member.user_id, v_party, v_roles, v_modes[1], v_modes,
       coalesce(v_region, 'BR'), 'waiting', now());
  end loop;

  update public.parties
     set game_modes = v_modes, region = coalesce(v_region, 'BR'), updated_at = now()
   where id = v_party;

  v_lobby := public.try_form_match(10);

  return jsonb_build_object('ok', true, 'lobby_id', v_lobby);
end;
$function$;

-- 3a. Força pela medalha real da Valve: a mesma conta do seedMmrFromRankTier (src/lib/mmr.ts), meio da estrela.
create or replace function public.liga_forca_medalha(p_rank_tier int)
returns int
language sql
immutable
set search_path = public
as $$
  select case
    when p_rank_tier is null or p_rank_tier <= 0 then null
    when p_rank_tier / 10 >= 8 then 5620
    when p_rank_tier / 10 = 7 then 4620 + greatest(0, least(5, p_rank_tier % 10) - 1) * 200 + 100
    when p_rank_tier / 10 between 1 and 6 then (p_rank_tier / 10 - 1) * 770 + greatest(0, least(5, p_rank_tier % 10) - 1) * 154 + 77
    else null
  end;
$$;

-- 3b. A melhor divisão dos jogadores (na ordem da fila) em dois times; null quando nenhuma fecha as funções.
-- Cada jogador: {entry_id, user_id, roles, forca, unidade}. A ordem de preferência é a do divisao.ts: separar os dois
-- mais fortes, depois a menor diferença, depois a menor máscara (bit i = o i-ésimo da fila nos Iluminados).
create or replace function public.liga_melhor_divisao(p_jogadores jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  n int := coalesce(jsonb_array_length(p_jogadores), 0);
  v_roles text[] := array['safelane', 'midlane', 'offlane', 'support', 'support_dedicated'];
  v_forca int[];
  v_unid text[];
  v_total bigint;
  v_p int;
  v_s int;
  c record;
  v_a jsonb;
  v_b jsonb;
  v_ra jsonb;
  v_rb jsonb;
begin
  if n < 2 or n % 2 <> 0 or n > 20 then return null; end if;
  select array_agg((t.e->>'forca')::int order by t.o), array_agg(t.e->>'unidade' order by t.o)
    into v_forca, v_unid
  from jsonb_array_elements(p_jogadores) with ordinality as t(e, o);
  select sum(x) into v_total from unnest(v_forca) as x;
  -- Os dois mais fortes (índice a partir de 0); no empate, quem chegou antes.
  select (array_agg(t.i::int - 1 order by t.f desc, t.i asc))[1], (array_agg(t.i::int - 1 order by t.f desc, t.i asc))[2]
    into v_p, v_s
  from unnest(v_forca) with ordinality as t(f, i);

  for c in
    select x.m, x.soma, x.separados
    from (
      select g.m,
             (select coalesce(sum(t.f), 0) from unnest(v_forca) with ordinality as t(f, i) where ((g.m >> (t.i::int - 1)) & 1) = 1)::bigint as soma,
             (((g.m >> v_p) & 1) <> ((g.m >> v_s) & 1)) as separados
      from generate_series(1, (1 << n) - 1, 2) as g(m)
      where (select count(*) from generate_series(0, n - 1) as b(i) where ((g.m >> b.i) & 1) = 1) = n / 2
        -- A unidade (party ou jogador solo) fica inteira de um lado só.
        and not exists (
          select 1
          from unnest(v_unid) with ordinality as u(unid, i)
          group by u.unid
          having count(distinct ((g.m >> (u.i::int - 1)) & 1)) > 1
        )
    ) x
    order by x.separados desc, abs(2 * x.soma - v_total) asc, x.m asc
  loop
    select jsonb_agg(t.e order by t.o) filter (where ((c.m >> (t.o::int - 1)) & 1) = 1),
           jsonb_agg(t.e order by t.o) filter (where ((c.m >> (t.o::int - 1)) & 1) = 0)
      into v_a, v_b
    from jsonb_array_elements(p_jogadores) with ordinality as t(e, o);
    v_ra := public._match_roles_bt(v_a, v_roles, 'radiant');
    continue when v_ra is null;
    v_rb := public._match_roles_bt(v_b, v_roles, 'dire');
    continue when v_rb is null;
    return jsonb_build_object(
      'radiant', v_ra,
      'dire', v_rb,
      'soma_radiant', c.soma,
      'soma_dire', v_total - c.soma,
      'diferenca', abs(2 * c.soma - v_total),
      'mais_fortes_separados', c.separados,
      'mascara', c.m
    );
  end loop;
  return null;
end;
$$;

revoke all on function public.liga_melhor_divisao(jsonb) from public, anon, authenticated;
grant execute on function public.liga_melhor_divisao(jsonb) to service_role;
revoke all on function public.liga_forca_medalha(int) from public, anon, authenticated;
grant execute on function public.liga_forca_medalha(int) to service_role;

-- 2 e 3c. A formação: por região e modo, primeiro o pool normal e depois o de baixa prioridade, nunca misturados.
create or replace function public.try_form_match(p_match_size integer default 10)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_team_size   int;
  v_cand        record;
  v_baixa       boolean;
  v_unit        record;
  v_sel         jsonb;
  v_count       int;
  v_div         jsonb;
  v_assigned    jsonb;
  v_ids         uuid[];
  v_enriched    jsonb;
  v_prop        uuid;
  v_all         boolean;
  v_season      int;
  v_anchor_mmr  numeric;
  v_anchor_wait numeric;
  v_window      int;
begin
  if p_match_size < 2 then return null; end if;
  if auth.uid() is not null
     and not public.is_admin()
     and not exists (
       select 1 from match_queue where user_id = auth.uid() and status = 'waiting'
     ) then
    return null;
  end if;
  perform pg_advisory_xact_lock(hashtext('try_form_match'));
  v_team_size := (p_match_size / 2)::int;
  select id into v_season from seasons where active limit 1;

  for v_cand in
    select mq.region, gm as mode
    from match_queue mq, unnest(mq.game_modes) gm
    where mq.status = 'waiting' and mq.proposal_id is null
      and mq.last_heartbeat > now() - interval '45 seconds'
    group by mq.region, gm
    having count(*) >= p_match_size
    order by count(*) desc, min(mq.joined_at) asc
  loop
    foreach v_baixa in array array[false, true] loop
      -- Âncora da faixa de MMR (só com a chave matchmaking_mmr_range ligada): a unidade que espera há mais tempo.
      v_anchor_mmr := null;
      select avg(mq.queue_mmr), extract(epoch from now() - min(mq.joined_at))
        into v_anchor_mmr, v_anchor_wait
      from match_queue mq
      where mq.status = 'waiting' and mq.proposal_id is null
        and mq.last_heartbeat > now() - interval '45 seconds'
        and v_cand.mode = any(mq.game_modes) and mq.region = v_cand.region
      group by coalesce(mq.party_id::text, mq.id::text)
      having not bool_or(public._conduta_bloqueado(mq.user_id))
         and bool_or(public._conduta_baixa_prioridade(mq.user_id) > 0) = v_baixa
      order by min(mq.joined_at) asc
      limit 1;
      continue when v_anchor_mmr is null;
      v_window := case
        when public.mmr_range_enabled()
          then least(2800, 600 + floor(coalesce(v_anchor_wait, 0) / 30)::int * 200)
        else 1000000000
      end;

      v_sel := '[]'::jsonb;
      v_count := 0;
      for v_unit in
        select count(*)::int as usize,
          jsonb_agg(jsonb_build_object(
            'entry_id', mq.id, 'user_id', mq.user_id, 'roles', coalesce(mq.roles, '[]'::jsonb),
            'forca', coalesce(public.liga_forca_medalha(nullif(ext.career->>'rankTier', '')::int), mq.queue_mmr, 1000),
            'unidade', coalesce(mq.party_id::text, mq.id::text)
          ) order by mq.joined_at, mq.id) as members
        from match_queue mq
        left join user_stats_extended ext on ext.user_id = mq.user_id
        where mq.status = 'waiting' and mq.proposal_id is null
          and mq.last_heartbeat > now() - interval '45 seconds'
          and v_cand.mode = any(mq.game_modes) and mq.region = v_cand.region
        group by coalesce(mq.party_id::text, mq.id::text)
        having not bool_or(public._conduta_bloqueado(mq.user_id))
           and bool_or(public._conduta_baixa_prioridade(mq.user_id) > 0) = v_baixa
           and abs(avg(mq.queue_mmr) - v_anchor_mmr) <= v_window
        order by min(mq.joined_at) asc, coalesce(mq.party_id::text, mq.id::text)
      loop
        exit when v_count = p_match_size;
        continue when v_unit.usize > v_team_size or v_count + v_unit.usize > p_match_size;
        v_sel := v_sel || v_unit.members;
        v_count := v_count + v_unit.usize;
      end loop;
      continue when v_count < p_match_size;

      v_div := public.liga_melhor_divisao(v_sel);
      continue when v_div is null;
      v_assigned := (v_div->'radiant') || (v_div->'dire');

      v_ids := array(select (a->>'entry_id')::uuid from jsonb_array_elements(v_assigned) a);

      select jsonb_agg(jsonb_build_object(
          'user_id', a->>'user_id', 'team', a->>'team', 'role', a->>'role',
          'name', coalesce(sl.persona, p.username, 'Jogador'),
          'avatar', coalesce(sl.avatar_url, p.avatar_url),
          'is_test', coalesce(p.is_tester, false), 'accepted', coalesce(p.is_tester, false),
          'rank_tier', nullif(ext.career->>'rankTier', '')::int,
          'leaderboard_rank', nullif(ext.career->>'leaderboardRank', '')::int,
          'level', coalesce(ul.current_level, 1), 'season_mmr', psm.mmr,
          'total_xp', coalesce(ul.total_xp_earned, 0)))
        into v_enriched
      from jsonb_array_elements(v_assigned) a
      left join steam_links sl on sl.user_id = (a->>'user_id')::uuid
      left join profiles p on p.id = (a->>'user_id')::uuid
      left join user_stats_extended ext on ext.user_id = (a->>'user_id')::uuid
      left join user_levels ul on ul.user_id = (a->>'user_id')::uuid
      left join player_season_mmr psm on psm.user_id = (a->>'user_id')::uuid and psm.season_id = v_season;

      insert into match_proposals (game_mode, tier, password, match_size, assignments, expires_at, region)
      values (v_cand.mode, 'livre', upper(substr(md5(random()::text), 1, 6)),
        case when p_match_size in (2, 4, 6, 10) then p_match_size else 10 end,
        v_enriched, now() + interval '60 seconds', v_cand.region)
      returning id into v_prop;

      update match_queue set proposal_id = v_prop where id = any(v_ids);

      v_all := not exists (select 1 from jsonb_array_elements(v_enriched) e
                           where (e->>'accepted')::boolean is not true);
      if v_all then return confirm_match_proposal(v_prop); end if;
      return null;
    end loop;
  end loop;
  return null;
end;
$function$;
