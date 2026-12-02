-- Teste de regressão da progressão (migrations 218, 219 e 220): o extrato de XP e Shards, a porta única
-- (conceder_progresso), os níveis de antes que nascem pagos, a sala concluída que dá XP uma vez, o fechamento
-- de user_levels, da sala (lobbies) e das funções de simulação, e a economia (partida na party, compra,
-- reembolso, marcos e o retroativo). Termina SEMPRE num erro proposital (RESULTADO: ...), então a transação
-- inteira volta e nada fica gravado.
-- PASSA quando todos os itens dizem "=ok"; cada "=FALHOU" é uma regressão. Os itens "219:" e "220:" só passam
-- com elas aplicadas. Antes disso, junte o SQL delas antes deste arquivo, numa consulta só: o erro do fim
-- desfaz as migrations junto.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/progressao.sql 4 10
do $$
declare
  a uuid;
  b uuid;
  c uuid;
  leg uuid;
  adm uuid;
  prod uuid;
  var uuid;
  pid uuid;
  oid_ uuid;
  lid uuid;
  v1 jsonb;
  v2 jsonb;
  n int;
  m int;
  x int;
  y int;
  lv0 int;
  lv1 int;
  xp0 int;
  sh0 int;
  sh1 int;
  premio2 int;
  i int;
  r text[] := '{}';
begin
  if to_regclass('public.progresso_extrato') is null then
    raise exception 'RESULTADO: extrato existe=FALHOU (migration 218 não aplicada)';
  end if;

  -- Contas: a, b e c sem XP, sem partida e sem pedido; leg no nível 2 com os 1.300 da escada antiga; o admin.
  select ul.user_id into a from public.user_levels ul join public.profiles p on p.id = ul.user_id
   where not coalesce(p.is_admin, false) and ul.total_xp_earned = 0 and ul.current_shards = 0
     and not exists (select 1 from public.party_participacoes pp where pp.user_id = ul.user_id)
     and not exists (select 1 from public.store_orders o where o.user_id = ul.user_id)
   order by ul.user_id limit 1;
  select ul.user_id into b from public.user_levels ul join public.profiles p on p.id = ul.user_id
   where not coalesce(p.is_admin, false) and ul.total_xp_earned = 0 and ul.current_shards = 0 and ul.user_id <> a
     and not exists (select 1 from public.party_participacoes pp where pp.user_id = ul.user_id)
   order by ul.user_id limit 1;
  select ul.user_id into c from public.user_levels ul join public.profiles p on p.id = ul.user_id
   where not coalesce(p.is_admin, false) and ul.total_xp_earned = 0 and ul.current_shards = 0 and ul.user_id not in (a, b)
     and not exists (select 1 from public.progresso_extrato e where e.user_id = ul.user_id)
   order by ul.user_id limit 1;
  select ul.user_id into leg from public.user_levels ul join public.profiles p on p.id = ul.user_id
   where not coalesce(p.is_admin, false) and ul.current_level = 2 and ul.current_shards > 0
     and not exists (select 1 from public.progresso_extrato e where e.user_id = ul.user_id and e.origem not in ('saldo_anterior', 'nivel'))
   order by ul.user_id limit 1;
  select id into adm from public.profiles where is_admin order by id limit 1;
  select p.id, v.id into prod, var from public.store_products p join public.store_product_variants v on v.product_id = p.id
   order by p.slug = 'vaga-na-party' desc, p.id limit 1;
  if a is null or b is null or c is null or leg is null or adm is null or prod is null then
    raise exception 'RESULTADO: faltam contas ou produto para testar';
  end if;

  -- ---------- 218: estrutura e portas ----------
  select count(*) into n from pg_class where oid = 'public.progresso_extrato'::regclass and relrowsecurity;
  r := array_append(r, 'RLS do extrato ligada=' || case when n = 1 then 'ok' else 'FALHOU' end);
  r := array_append(r, 'visitante e logado não concedem=' || case when
    not has_function_privilege('anon', 'public.conceder_progresso(uuid, integer, integer, text, text, text, timestamptz)', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.conceder_progresso(uuid, integer, integer, text, text, text, timestamptz)', 'EXECUTE')
    then 'ok' else 'FALHOU' end);
  r := array_append(r, 'award_xp fechada=' || case when
    not has_function_privilege('anon', 'public.award_xp(uuid, integer, text, jsonb)', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.award_xp(uuid, integer, text, jsonb)', 'EXECUTE')
    then 'ok' else 'FALHOU' end);
  r := array_append(r, 'meu_progresso só para logado=' || case when
    not has_function_privilege('anon', 'public.meu_progresso()', 'EXECUTE')
    and has_function_privilege('authenticated', 'public.meu_progresso()', 'EXECUTE')
    then 'ok' else 'FALHOU' end);

  -- O extrato de toda conta soma o saldo dela.
  select count(*) into n
    from public.user_levels ul
    left join (select e.user_id, sum(e.xp) sx, sum(e.shards) ss from public.progresso_extrato e group by 1) e on e.user_id = ul.user_id
   where coalesce(e.sx, 0) <> ul.total_xp_earned or coalesce(e.ss, 0) <> ul.current_shards;
  r := array_append(r, 'extrato soma o saldo=' || case when n = 0 then 'ok' else 'FALHOU(' || n || ')' end);

  -- Cada nível que a conta tem está pago (pela escada antiga, sem crédito novo, ou pelo extrato).
  select count(*) into n
    from public.user_levels ul
   cross join lateral generate_series(2, ul.current_level) as l(nivel)
   where ul.current_level >= 2
     and (select count(*) filter (where e.origem = 'nivel') - count(*) filter (where e.origem = 'nivel_estorno')
            from public.progresso_extrato e where e.user_id = ul.user_id and e.nivel = l.nivel) <> 1;
  r := array_append(r, 'níveis de antes nascem pagos=' || case when n = 0 then 'ok' else 'FALHOU(' || n || ')' end);
  select count(*) into n from public.progresso_extrato e
   where e.origem = 'nivel' and e.shards = 0 and e.user_id = leg and e.nivel = 2;
  r := array_append(r, 'nível 2 de quem já tinha, sem crédito novo=' || case when n = 1 then 'ok' else 'FALHOU' end);

  -- ---------- 218: a mesma chave concede uma vez ----------
  select current_shards into sh0 from public.user_levels where user_id = a;
  v1 := public.conceder_progresso(a, 10, 30, 'marco', 'teste-progressao:' || a, 'Teste');
  v2 := public.conceder_progresso(a, 10, 30, 'marco', 'teste-progressao:' || a, 'Teste');
  select current_shards into sh1 from public.user_levels where user_id = a;
  select count(*) into n from public.progresso_extrato where origem = 'marco' and chave = 'teste-progressao:' || a;
  r := array_append(r, 'mesma chave concede uma vez=' || case when (v1->>'concedido')::boolean and not (v2->>'concedido')::boolean
    and sh1 = sh0 + 30 and n = 1 then 'ok' else 'FALHOU' end);

  -- ---------- 218: recompensa de nível paga uma vez, estornada no reembolso, paga de novo ao voltar ----------
  select shards_reward into premio2 from public.level_thresholds where level = 2;
  v1 := public.conceder_progresso(a, 400, 0, 'compra', 'teste-progressao:compra-1:' || a, 'Teste');
  select current_shards into x from public.user_levels where user_id = a;
  select coalesce(sum(shards), 0) into n from public.progresso_extrato where user_id = a and nivel = 2;
  r := array_append(r, 'subir de nível paga a recompensa=' || case when (v1->>'nivel')::int = 2 and x = sh1 + premio2 and n = premio2 then 'ok' else 'FALHOU' end);
  v1 := public.conceder_progresso(a, -400, 0, 'reembolso', 'teste-progressao:compra-1:' || a, 'Teste');
  select current_shards into x from public.user_levels where user_id = a;
  select coalesce(sum(shards), 0) into n from public.progresso_extrato where user_id = a and nivel = 2;
  r := array_append(r, 'reembolso estorna a recompensa=' || case when (v1->>'nivel')::int = 1 and x = sh1 and n = 0 then 'ok' else 'FALHOU' end);
  v1 := public.conceder_progresso(a, 400, 0, 'compra', 'teste-progressao:compra-2:' || a, 'Teste');
  select coalesce(sum(shards), 0), count(*) filter (where origem = 'nivel') into n, m from public.progresso_extrato where user_id = a and nivel = 2;
  r := array_append(r, 'voltar ao nível paga uma vez=' || case when (v1->>'nivel')::int = 2 and n = premio2 and m = 2 then 'ok' else 'FALHOU' end);

  select current_shards into sh0 from public.user_levels where user_id = b;
  v1 := public.conceder_progresso(b, 400, 0, 'quiz', 'teste-progressao:quiz:' || b, 'Teste');
  select current_shards into x from public.user_levels where user_id = b;
  select count(*) into n from public.progresso_extrato where user_id = b and nivel = 2 and origem = 'nivel' and shards = 0;
  r := array_append(r, 'quiz sobe sem a recompensa=' || case when (v1->>'nivel')::int = 2 and x = sh0 and n = 1 then 'ok' else 'FALHOU' end);

  begin
    perform public.conceder_progresso(a, 0, -10, 'marco', 'teste-progressao:debito:' || a, 'Teste');
    r := array_append(r, 'débito de Shards recusado=FALHOU');
  exception when others then
    r := array_append(r, 'débito de Shards recusado=ok');
  end;
  begin
    perform public.conceder_progresso(a, 0, 10, 'nivel', 'teste-progressao:nivel:' || a, 'Teste');
    r := array_append(r, 'origem do extrato recusada=FALHOU');
  exception when others then
    r := array_append(r, 'origem do extrato recusada=ok');
  end;

  -- ---------- 218: sala concluída (gatilho trg_award_xp_match) passa pela porta única, uma vez por jogador ----------
  insert into public.lobbies (name, password, created_by, status) values ('Teste da progressão', 'teste', a, 'in_progress') returning id into lid;
  insert into public.lobby_players (lobby_id, user_id, team, slot) values (lid, a, 'radiant', 0), (lid, b, 'dire', 0);
  select total_xp_earned into x from public.user_levels where user_id = a;
  update public.lobbies set status = 'completed' where id = lid;
  update public.lobbies set status = 'in_progress' where id = lid;
  update public.lobbies set status = 'completed' where id = lid;
  select total_xp_earned into y from public.user_levels where user_id = a;
  select count(*) into n from public.progresso_extrato
   where origem = 'legado' and user_id in (a, b) and xp = 50 and chave like 'match_completed:%';
  r := array_append(r, 'sala concluída dá XP uma vez por jogador=' || case when y = x + 50 and n = 2 then 'ok' else 'FALHOU(' || (y - x) || ',' || n || ')' end);

  -- ---------- 218: cada um lê só o próprio ----------
  select current_level, total_xp_earned, current_shards into lv0, xp0, sh0 from public.user_levels where user_id = a;
  set local role service_role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.progresso_extrato where user_id = b;
  r := array_append(r, 'não lê o extrato de outro=' || case when n = 0 then 'ok' else 'FALHOU' end);
  select count(*) into n from public.progresso_extrato where user_id = a;
  r := array_append(r, 'lê o próprio extrato=' || case when n > 0 then 'ok' else 'FALHOU' end);
  select count(*), max(p.nivel), max(p.xp_total), max(p.shards) into n, x, y, m from public.meu_progresso() p;
  r := array_append(r, 'meu_progresso devolve o próprio=' || case when n = 1 and x = lv0 and y = xp0 and m = sh0 then 'ok' else 'FALHOU' end);
  begin
    insert into public.progresso_extrato (user_id, shards, origem, chave, descricao) values (a, 999999, 'marco', 'invasao:' || a, 'x');
    r := array_append(r, 'não grava no extrato=FALHOU');
  exception when others then
    r := array_append(r, 'não grava no extrato=ok');
  end;
  begin
    update public.progresso_extrato set shards = 999999 where user_id = a;
    get diagnostics n = row_count;
    r := array_append(r, 'não altera o extrato=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'não altera o extrato=ok');
  end;
  begin
    update public.user_levels set current_shards = 999999, current_level = 30 where user_id = a;
    get diagnostics n = row_count;
    r := array_append(r, 'não altera a própria linha de nível=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'não altera a própria linha de nível=ok');
  end;
  begin
    execute 'select count(*) from public.user_levels where user_id = $1 and current_shards >= 0' into n using b;
    r := array_append(r, '219: não lê o saldo de outro=FALHOU');
  exception when insufficient_privilege then
    r := array_append(r, '219: não lê o saldo de outro=ok');
  end;
  begin
    execute 'select count(*) from public.user_levels where user_id = $1 and total_shards_earned >= 0' into n using a;
    r := array_append(r, '219: saldo só pela meu_progresso=FALHOU');
  exception when insufficient_privilege then
    r := array_append(r, '219: saldo só pela meu_progresso=ok');
  end;
  begin
    execute 'select count(*) from public.user_levels where user_id = $1 and current_level >= 1 and total_xp_earned >= 0' into n using b;
    r := array_append(r, 'nível e XP seguem públicos=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'nível e XP seguem públicos=FALHOU');
  end;
  reset role;

  set local role anon;
  begin
    execute 'select count(*) from public.progresso_extrato' into n;
    r := array_append(r, 'visitante não lê o extrato=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when insufficient_privilege then
    r := array_append(r, 'visitante não lê o extrato=ok');
  end;
  begin
    execute 'select count(*) from public.user_levels where current_shards > 0' into n;
    r := array_append(r, '219: visitante não lê saldo=FALHOU');
  exception when insufficient_privilege then
    r := array_append(r, '219: visitante não lê saldo=ok');
  end;
  reset role;

  -- ---------- 219: ninguém cria a própria linha de user_levels ----------
  delete from public.user_levels where user_id = c;
  set local role service_role;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.user_levels (user_id, current_level, current_shards, total_shards_earned) values (c, 30, 999999, 999999);
    r := array_append(r, '219: não cria a própria linha=FALHOU');
  exception when others then
    r := array_append(r, '219: não cria a própria linha=ok');
  end;
  reset role;
  insert into public.user_levels (user_id) values (c) on conflict (user_id) do nothing;
  r := array_append(r, '219: XP do quiz só pelo servidor=' || case when
    not has_function_privilege('authenticated', 'public.grant_doctrine_question_xp()', 'EXECUTE') then 'ok' else 'FALHOU' end);

  -- ---------- 219: quem criou a sala não muda estado, senha nem partida; cria só com o formulário ----------
  insert into public.lobbies (name, password, created_by, status) values ('Teste da progressão 2', 'teste', a, 'in_progress') returning id into lid;
  insert into public.lobby_players (lobby_id, user_id, team, slot) values (lid, a, 'radiant', 0);
  insert into public.subscriptions (user_id, status, next_payment_date, tier) values (a, 'authorized', now() + interval '30 days', 'battlepass');
  select total_xp_earned into x from public.user_levels where user_id = a;
  set local role service_role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    update public.lobbies set status = 'completed' where id = lid;
    get diagnostics n = row_count;
    r := array_append(r, '219: criador não conclui a sala=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when insufficient_privilege then
    r := array_append(r, '219: criador não conclui a sala=ok');
  end;
  begin
    update public.lobbies set password = 'invasao', dota_match_id = 123 where id = lid;
    get diagnostics n = row_count;
    r := array_append(r, '219: criador não troca senha nem partida=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when insufficient_privilege then
    r := array_append(r, '219: criador não troca senha nem partida=ok');
  end;
  -- Sala em andamento já não se renomeia (222: o criador mexe só na sala manual aberta, em scripts/seguranca/lobbies.sql).
  begin
    update public.lobbies set name = 'Sala renomeada' where id = lid;
    get diagnostics n = row_count;
    r := array_append(r, '222: criador não renomeia sala em andamento=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when insufficient_privilege then
    r := array_append(r, '222: criador não renomeia sala em andamento=ok');
  end;
  begin
    insert into public.lobbies (name, password, created_by, status) values ('Sala forjada', 'teste', a, 'completed');
    r := array_append(r, '219: sala não nasce com estado escolhido=FALHOU');
  exception when insufficient_privilege then
    r := array_append(r, '219: sala não nasce com estado escolhido=ok');
  end;
  begin
    insert into public.lobbies (name, password, game_mode, created_by) values ('Sala do formulário', 'abcd', 'all_pick', a);
    r := array_append(r, 'assinante ainda cria sala pelo formulário=ok');
  exception when others then
    r := array_append(r, 'assinante ainda cria sala pelo formulário=FALHOU');
  end;
  reset role;
  select total_xp_earned into y from public.user_levels where user_id = a;
  r := array_append(r, '219: sala forjada não dá XP=' || case when y = x then 'ok' else 'FALHOU(' || (y - x) || ')' end);
  r := array_append(r, '219: funções de simulação fechadas=' || case when
    not has_function_privilege('anon', 'public.seed_fake_user(text, text)', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.seed_fake_user(text, text)', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.seed_fake_pro(text, text, text, integer, boolean, integer)', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.seed_fake_queue(uuid, integer, text)', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.set_queue_mmr()', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.set_queue_region()', 'EXECUTE')
    then 'ok' else 'FALHOU' end);

  -- ---------- 220: recompensa de nível = metade do XP do nível, arredondada para 50 ----------
  select count(*) filter (where shards_reward = (round(xp_required / 100.0) * 50)::int), sum(shards_reward)
    into n, m from public.level_thresholds where level between 2 and 30;
  r := array_append(r, '220: recompensa por nível=' || case when n = 29 and m = 36000 then 'ok' else 'FALHOU(' || n || ',' || m || ')' end);

  -- ---------- 220: partida na party ----------
  insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
  values (a, 'jogou', 900000000001, now() - interval '20 hours', false) returning id into pid;
  select count(*) into n from public.progresso_extrato where origem = 'party' and chave = pid::text and user_id = a and xp = 100 and shards = 200;
  select count(*) into m from public.progresso_extrato where origem = 'marco' and chave = a || ':primeira_partida' and shards = 200;
  r := array_append(r, '220: partida dá XP e Shards=' || case when n = 1 then 'ok' else 'FALHOU' end);
  r := array_append(r, '220: primeira partida dá o marco=' || case when m = 1 then 'ok' else 'FALHOU' end);
  update public.party_participacoes set kind = 'jogou' where id = pid;
  select count(*) into n from public.progresso_extrato where origem = 'party' and chave = pid::text;
  r := array_append(r, '220: mesma partida não paga duas vezes=' || case when n = 1 then 'ok' else 'FALHOU' end);

  insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
  values (a, 'jogou', 900000000002, now() - interval '19 hours', true) returning id into pid;
  select count(*) into n from public.progresso_extrato where chave = pid::text;
  insert into public.party_participacoes (user_id, kind, played_at, is_test)
  values (a, 'nao_apareceu', now() - interval '19 hours', false) returning id into pid;
  select n + count(*) into n from public.progresso_extrato where chave = pid::text;
  insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
  values (adm, 'jogou', 900000000003, now() - interval '19 hours', false) returning id into pid;
  select n + count(*) into n from public.progresso_extrato where chave = pid::text;
  r := array_append(r, '220: teste, ausência e admin não dão nada=' || case when n = 0 then 'ok' else 'FALHOU' end);

  for i in 1..9 loop
    insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
    values (a, 'jogou', 900000000010 + i, now() - interval '18 hours' + make_interval(mins => i), false);
  end loop;
  select count(*), coalesce(sum(shards), 0) into n, m from public.progresso_extrato where origem = 'marco' and chave = a || ':dez_partidas';
  r := array_append(r, '220: décima partida dá o marco uma vez=' || case when n = 1 and m = 500 then 'ok' else 'FALHOU' end);

  -- ---------- 220: compra, pagamento repetido e reembolso ----------
  select current_level, total_xp_earned, current_shards into lv0, xp0, sh0 from public.user_levels where user_id = a;
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
                                   buyer_name, buyer_email, buyer_whatsapp, payment_method, status, is_test)
  values (prod, var, 'Teste da progressão', 'Teste', 50099, a, 'Teste', 'teste@progressao.invalid', '5531999999999', 'pix', 'pendente', false)
  returning id into oid_;
  update public.store_orders set status = 'pago', paid_at = now() where id = oid_;
  select current_level, total_xp_earned into lv1, x from public.user_levels where user_id = a;
  select count(*) into n from public.progresso_extrato where origem = 'compra' and chave = oid_::text and xp = 500 and shards = 0;
  r := array_append(r, '220: compra paga dá 1 XP por real=' || case when n = 1 and x = xp0 + 500 then 'ok' else 'FALHOU' end);
  r := array_append(r, '220: a compra de teste sobe de nível=' || case when lv1 > lv0 then 'ok' else 'FALHOU(' || lv0 || '->' || lv1 || ')' end);
  update public.store_orders set status = 'em_revisao' where id = oid_;
  update public.store_orders set status = 'pago' where id = oid_;
  select count(*) into n from public.progresso_extrato where origem = 'compra' and chave = oid_::text;
  select total_xp_earned into x from public.user_levels where user_id = a;
  r := array_append(r, '220: pagar de novo não dá em dobro=' || case when n = 1 and x = xp0 + 500 then 'ok' else 'FALHOU' end);
  update public.store_orders set status = 'reembolsado' where id = oid_;
  select current_level, total_xp_earned, current_shards into lv1, x, y from public.user_levels where user_id = a;
  select count(*) into n from public.progresso_extrato where origem = 'reembolso' and chave = oid_::text and xp = -500;
  r := array_append(r, '220: reembolso tira o XP e a recompensa=' || case when n = 1 and lv1 = lv0 and x = xp0 and y = sh0 then 'ok'
    else 'FALHOU(' || lv1 || ',' || x || ',' || y || ')' end);
  update public.store_orders set status = 'pago' where id = oid_;
  update public.store_orders set status = 'reembolsado' where id = oid_;
  select current_level, total_xp_earned, current_shards into lv1, x, y from public.user_levels where user_id = a;
  select count(*) into n from public.progresso_extrato where chave = oid_::text;
  r := array_append(r, '220: reembolso repetido não mexe de novo=' || case when n = 2 and lv1 = lv0 and x = xp0 and y = sh0 then 'ok' else 'FALHOU' end);

  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
                                   buyer_name, buyer_email, buyer_whatsapp, payment_method, status, is_test)
  values (prod, var, 'Teste', 'Teste', 10000, a, 'Teste', 'teste@progressao.invalid', '5531999999999', 'pix', 'pago', true),
         (prod, var, 'Teste', 'Teste', 10000, adm, 'Teste', 'teste@progressao.invalid', '5531999999999', 'pix', 'pago', false),
         (prod, var, 'Teste', 'Teste', 10000, null, 'Teste', 'teste@progressao.invalid', '5531999999999', 'pix', 'pago', false);
  select count(*) into n from public.progresso_extrato e join public.store_orders o on o.id::text = e.chave
   where e.origem = 'compra' and o.product_title = 'Teste';
  r := array_append(r, '220: compra de teste, de admin e sem conta não dão XP=' || case when n = 0 then 'ok' else 'FALHOU' end);

  -- ---------- 220: o retroativo roda de novo sem dar nada ----------
  begin
    execute 'select public.progresso_retroativo()' into v1;
    r := array_append(r, '220: retroativo idempotente=' || case when (v1->>'partidas')::int = 0 and (v1->>'compras')::int = 0
      and (v1->>'marcos')::int = 0 then 'ok' else 'FALHOU(' || v1::text || ')' end);
  exception when others then
    r := array_append(r, '220: retroativo idempotente=FALHOU');
  end;

  -- ---------- depois de tudo: o extrato ainda soma o saldo e cada nível tem a recompensa certa ----------
  select count(*) into n
    from public.user_levels ul
    left join (select e.user_id, sum(e.xp) sx, sum(e.shards) ss from public.progresso_extrato e group by 1) e on e.user_id = ul.user_id
   where coalesce(e.sx, 0) <> ul.total_xp_earned or coalesce(e.ss, 0) <> ul.current_shards;
  select count(*) into m from public.progresso_extrato e
   where not exists (select 1 from public.user_levels ul where ul.user_id = e.user_id);
  r := array_append(r, 'extrato soma o saldo no fim=' || case when n = 0 and m = 0 then 'ok' else 'FALHOU(' || n || ',' || m || ')' end);
  select count(*) into n
    from public.user_levels ul
   cross join lateral generate_series(2, ul.current_level) as l(nivel)
   where ul.current_level >= 2
     and (select count(*) filter (where e.origem = 'nivel') - count(*) filter (where e.origem = 'nivel_estorno')
            from public.progresso_extrato e where e.user_id = ul.user_id and e.nivel = l.nivel) <> 1;
  select count(*) into m
    from (select e.user_id, e.nivel, sum(e.shards) s from public.progresso_extrato e where e.nivel is not null group by 1, 2) q
    join public.user_levels ul on ul.user_id = q.user_id
   where q.nivel > ul.current_level and q.s <> 0;
  r := array_append(r, 'recompensa só dos níveis que a conta tem=' || case when n = 0 and m = 0 then 'ok' else 'FALHOU(' || n || ',' || m || ')' end);

  -- ---------- 218: nível que nasceu pago não paga de novo (cena montada: a conta volta ao nível 1) ----------
  select current_shards into sh0 from public.user_levels where user_id = leg;
  update public.user_levels set total_xp_earned = 0, current_level = 1 where user_id = leg;
  v1 := public.conceder_progresso(leg, 400, 0, 'compra', 'teste-progressao:legado:' || leg, 'Teste');
  select current_shards into x from public.user_levels where user_id = leg;
  select count(*) into n from public.progresso_extrato where user_id = leg and nivel = 2;
  r := array_append(r, 'nível que nasceu pago não paga de novo=' || case when (v1->>'nivel')::int = 2 and x = sh0 and n = 1 then 'ok' else 'FALHOU' end);

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
