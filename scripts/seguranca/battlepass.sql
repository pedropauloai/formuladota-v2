-- Teste de regressão das regras do Battlepass (migrations 190, 192, 193, 194 e 310). Usa jogadores reais, grava
-- assinaturas e pagamentos de teste e termina SEMPRE num erro proposital (RESULTADO: ...), então a
-- transação inteira volta e nada fica gravado.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql.mjs nyvbfdsxjpiwgdroptdi file scripts/seguranca/battlepass.sql
do $$
declare
  u uuid;
  u2 uuid;
  u3 uuid;
  u4 uuid;
  u5 uuid;
  s1 uuid;
  s2 uuid;
  s3 uuid;
  s4 uuid;
  s5 uuid;
  p1 uuid;
  p2 uuid;
  p3 uuid;
  p4 uuid;
  live uuid;
  b1 uuid;
  b2 uuid;
  b3 uuid;
  st text;
  n int;
  ok boolean;
  total int;
  t1 timestamptz;
  t2 timestamptz;
  r text[] := '{}';
begin
  select id into u from public.profiles where not coalesce(is_admin, false) order by id limit 1;
  select id into u2 from public.profiles where not coalesce(is_admin, false) and id <> u order by id limit 1;
  if u is null or u2 is null then raise exception 'RESULTADO: sem jogadores de teste'; end if;
  -- Estado limpo: nenhuma assinatura de teste dos dois no caminho do índice de uma ativa por pessoa.
  delete from public.subscriptions where user_id in (u, u2) and is_test;
  update public.subscriptions set status = 'cancelled' where user_id in (u, u2) and status in ('pending', 'authorized', 'paused');

  -- A. Logado não cria assinatura para si (a brecha da política antiga de INSERT).
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  begin
    insert into public.subscriptions (user_id, status, tier, provider, next_payment_date, is_test)
    values (u, 'authorized', 'battlepass', 'pix', now() + interval '30 days', true);
    r := array_append(r, 'A_logado_cria_assinatura=FALHOU(gravou)'::text);
  exception when others then
    r := array_append(r, 'A_logado_cria_assinatura=ok'::text);
  end;
  reset role;

  -- Assinatura de teste de u, criada pelo servidor.
  insert into public.subscriptions (user_id, status, tier, provider, is_test)
  values (u, 'pending', 'battlepass', 'pix', true) returning id into s1;

  -- B. Logado não estica a própria assinatura nem apaga.
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  begin
    update public.subscriptions set status = 'authorized', next_payment_date = now() + interval '1 year' where id = s1;
    get diagnostics n = row_count;
    r := array_append(r, ('B_logado_estica_assinatura=FALHOU(' || n || ' linha)')::text);
  exception when others then
    r := array_append(r, 'B_logado_estica_assinatura=ok'::text);
  end;
  begin
    delete from public.subscriptions where id = s1;
    get diagnostics n = row_count;
    if n = 0 then
      r := array_append(r, 'B_logado_apaga_assinatura=ok'::text);
    else
      r := array_append(r, ('B_logado_apaga_assinatura=FALHOU(' || n || ' linha)')::text);
    end if;
  exception when others then
    r := array_append(r, 'B_logado_apaga_assinatura=ok'::text);
  end;
  -- Controle: o dono lê a própria assinatura.
  select count(*) into n from public.subscriptions where id = s1;
  r := array_append(r, ('B_dono_le_assinatura=' || case when n = 1 then 'ok' else 'FALHOU(' || n || ')' end)::text);
  reset role;

  -- C. Funções do Battlepass fechadas a visitante e logado.
  select not (
    has_function_privilege('anon', 'public.battlepass_pix_confirmar(uuid, text, integer, jsonb)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_pix_confirmar(uuid, text, integer, jsonb)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_cartao_cobranca(uuid, text, text, integer, timestamptz, timestamptz, jsonb)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_pedir_reembolso(uuid, boolean)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_ativo(uuid, boolean)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_membros(uuid[], boolean)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.party_ultima_vez(uuid[], boolean)', 'EXECUTE')
    or has_function_privilege('anon', 'public.party_ultima_vez(uuid[], boolean)', 'EXECUTE')
  ) into ok;
  r := array_append(r, ('C_funcoes_fechadas=' || case when ok then 'ok' else 'FALHOU' end)::text);

  -- D. Pix confirmado ativa por 30 dias; a segunda confirmação do mesmo pagamento não soma.
  insert into public.subscription_payments (subscription_id, user_id, method, amount_cents, is_test)
  values (s1, u, 'pix', 12000, true) returning id into p1;
  st := public.battlepass_pix_confirmar(p1, 'teste-mp-1', 12000, '{}'::jsonb);
  select next_payment_date into t1 from public.subscriptions where id = s1;
  r := array_append(r, ('D_pix_ativa=' || case when st = 'pago' and t1 between now() + interval '29 days' and now() + interval '31 days'
    and public.battlepass_ativo(u, true) then 'ok' else 'FALHOU(' || st || ')' end)::text);
  st := public.battlepass_pix_confirmar(p1, 'teste-mp-1', 12000, '{}'::jsonb);
  select next_payment_date into t2 from public.subscriptions where id = s1;
  r := array_append(r, ('D_pix_repetido_nao_soma=' || case when st = 'nada' and t2 = t1 then 'ok' else 'FALHOU(' || st || ')' end)::text);

  -- E. Segundo Pix soma 30 dias a partir do fim do primeiro.
  insert into public.subscription_payments (subscription_id, user_id, method, amount_cents, is_test)
  values (s1, u, 'pix', 12000, true) returning id into p2;
  st := public.battlepass_pix_confirmar(p2, 'teste-mp-2', 12000, '{}'::jsonb);
  select next_payment_date into t2 from public.subscriptions where id = s1;
  r := array_append(r, ('E_segundo_pix_soma=' || case when st = 'pago' and t2 = t1 + interval '30 days' then 'ok' else 'FALHOU(' || st || ')' end)::text);

  -- F. O selo: battlepass_membros acha u e não acha u2; ninguém do ambiente de produção vira membro.
  select count(*) into n from public.battlepass_membros(array[u, u2], true) m where m = u;
  select count(*) + n into n from public.battlepass_membros(array[u, u2], true) m where m = u2;
  r := array_append(r, ('F_selo_so_do_assinante=' || case when n = 1 and not public.battlepass_ativo(u, false) then 'ok' else 'FALHOU(' || n || ')' end)::text);

  -- G. O dono lê os próprios pagamentos; o outro jogador não lê.
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  select count(*) into n from public.subscription_payments where subscription_id = s1;
  perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
  select n * 10 + count(*) into n from public.subscription_payments where subscription_id = s1;
  r := array_append(r, ('G_pagamentos_so_do_dono=' || case when n = 20 then 'ok' else 'FALHOU(' || n || ')' end)::text);
  begin
    update public.subscription_payments set status = 'pago' where subscription_id = s1;
    get diagnostics n = row_count;
    r := array_append(r, ('G_logado_grava_pagamento=' || case when n = 0 then 'ok' else 'FALHOU(' || n || ' linha)' end)::text);
  exception when others then
    r := array_append(r, 'G_logado_grava_pagamento=ok'::text);
  end;
  reset role;

  -- H. Garantia de 7 dias da primeira assinatura: devolve tudo o que foi pago no prazo e encerra o acesso; a mesma
  --    assinatura não devolve duas vezes.
  total := public.battlepass_pedir_reembolso(u, true);
  r := array_append(r, ('H_reembolso_devolve_tudo=' || case when total = 24000 and not public.battlepass_ativo(u, true) then 'ok'
    else 'FALHOU(' || coalesce(total::text, 'null') || ')' end)::text);
  select count(*) into n from public.subscription_payments where subscription_id = s1 and status = 'reembolso_pedido';
  r := array_append(r, ('H_pagamentos_marcados=' || case when n = 2 then 'ok' else 'FALHOU(' || n || ')' end)::text);
  total := public.battlepass_pedir_reembolso(u, true);
  r := array_append(r, ('H_sem_segundo_reembolso_na_mesma_assinatura=' || case when total is null then 'ok' else 'FALHOU(' || total || ')' end)::text);

  -- I. Cartão: a cobrança grava uma vez só pelo ID e estica o período; depois de 7 dias não há garantia.
  insert into public.subscriptions (user_id, status, tier, provider, mp_preapproval_id, is_test)
  values (u2, 'pending', 'battlepass', 'mp', 'teste-preapproval-bp', true) returning id into s2;
  ok := public.battlepass_cartao_cobranca(s2, 'teste-auth-1', 'teste-mp-3', 12000, now() - interval '8 days', now() + interval '22 days', '{}'::jsonb);
  select status, next_payment_date into st, t1 from public.subscriptions where id = s2;
  r := array_append(r, ('I_cobranca_ativa=' || case when ok and st = 'authorized' and t1 > now() + interval '21 days' then 'ok' else 'FALHOU(' || st || ')' end)::text);
  ok := public.battlepass_cartao_cobranca(s2, 'teste-auth-1', 'teste-mp-3', 12000, now() - interval '8 days', now() + interval '22 days', '{}'::jsonb);
  select count(*) into n from public.subscription_payments where subscription_id = s2;
  r := array_append(r, ('I_cobranca_repetida=' || case when not ok and n = 1 then 'ok' else 'FALHOU(' || n || ')' end)::text);
  total := public.battlepass_pedir_reembolso(u2, true);
  r := array_append(r, ('I_sem_garantia_depois_de_7_dias=' || case when total is null and public.battlepass_ativo(u2, true) then 'ok'
    else 'FALHOU(' || coalesce(total::text, 'null') || ')' end)::text);

  -- J. Lobby elite aceita o Battlepass (com Imortal e Místico) e recusa sem ele.
  update public.profiles set mmr_atual = 6500 where id = u2;
  insert into public.user_levels (user_id, current_level) values (u2, 30)
    on conflict (user_id) do update set current_level = 30;
  ok := public.can_join_elite(u2);
  update public.subscriptions set next_payment_date = now() - interval '1 day' where id = s2;
  r := array_append(r, ('J_elite_com_battlepass=' || case when ok and not public.can_join_elite(u2) then 'ok' else 'FALHOU' end)::text);

  -- M. Cartão cancelado ainda valendo (10 dias) e um Pix pago: o Pix soma depois do fim do cartão (193).
  update public.subscriptions set status = 'cancelled', next_payment_date = now() + interval '10 days' where id = s2;
  insert into public.subscriptions (user_id, status, tier, provider, is_test)
  values (u2, 'pending', 'battlepass', 'pix', true) returning id into s1;
  insert into public.subscription_payments (subscription_id, user_id, method, amount_cents, is_test)
  values (s1, u2, 'pix', 12000, true) returning id into p3;
  st := public.battlepass_pix_confirmar(p3, 'teste-mp-4', 12000, '{}'::jsonb);
  select period_start into t1 from public.subscription_payments where id = p3;
  r := array_append(r, ('M_pix_soma_depois_do_cartao=' || case when st = 'pago' and t1 between now() + interval '9 days' and now() + interval '11 days'
    then 'ok' else 'FALHOU(' || coalesce(st, 'null') || ' ' || coalesce(t1::text, 'null') || ')' end)::text);

  -- K. Revezamento: a última vez conta jogou e "não apareceu"; a mesma partida não grava duas vezes.
  insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
  values (u, 'jogou', 1, now() - interval '2 days', true);
  insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
  values (u, 'nao_apareceu', null, now() - interval '1 hour', true);
  begin
    insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
    values (u, 'jogou', 1, now(), true);
    r := array_append(r, 'K_partida_unica=FALHOU(gravou)'::text);
  exception when unique_violation then
    r := array_append(r, 'K_partida_unica=ok'::text);
  end;
  select ultima into t1 from public.party_ultima_vez(array[u, u2], true) where user_id = u;
  select count(*) into n from public.party_ultima_vez(array[u, u2], true) where user_id = u2;
  r := array_append(r, ('K_ultima_vez=' || case when t1 > now() - interval '2 hours' and n = 0 then 'ok' else 'FALHOU' end)::text);

  -- N a R. A fila da party com o Battlepass (migration 192), numa live de teste.
  update public.store_live_sessions set status = 'encerrada' where is_test and status = 'ao_vivo';
  update public.store_bookings set queue_state = 'removido' where is_test and queue_state in ('aguardando', 'na_party');
  delete from public.party_participacoes where is_test and user_id in (u, u2);
  -- u2 volta a ter Battlepass ativo (Pix de M); u não tem (pediu reembolso em H).
  live := public.party_fila_abrir_live(true, 2, 1, null);
  insert into public.steam_links (user_id, steam_id_64, persona)
    values (u2, '7656119' || lpad((floor(random() * 1e10))::bigint::text, 10, '0'), 'Teste BP')
    on conflict (user_id) do nothing;
  insert into public.steam_links (user_id, steam_id_64, persona)
    values (u, '7656119' || lpad((floor(random() * 1e10))::bigint::text, 10, '0'), 'Teste BP 2')
    on conflict (user_id) do nothing;

  -- N. Desde 30/11/2026 o Battlepass não dá a party com o PPA (ela se vende por partida): o assinante não entra na
  --    fila sem pagar.
  b1 := public.party_fila_entrar_battlepass(u2, true);
  r := array_append(r, ('N_assinante_nao_entra_sem_pagar=' || case when b1 is null then 'ok' else 'FALHOU(entrou)' end)::text);

  -- O. Revezamento: quem jogou há mais tempo é chamado antes de quem jogou agora há pouco.
  --    u ganha uma entrada paga (sem Battlepass), e a última vez de u2 fica mais recente que a de u.
  select p.id, pv.id into p1, p2 from public.store_products p join public.store_product_variants pv on pv.product_id = p.id where p.slug = 'vaga-na-party' limit 1;
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id, buyer_name, buyer_email, buyer_whatsapp, payment_method, status, is_test)
    values (p1, p2, 'Vaga na party da live', 'Por partida', 2500, 1, u, 'Teste BP', 'teste.bp@formuladota.com.br', null, 'pix', 'pago', true) returning id into p3;
  b3 := public.store_reservar_fila(p3, p1, 1, null, true);
  insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test) values (u2, 'jogou', 11, now() - interval '1 hour', true);
  insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test) values (u, 'jogou', 12, now() - interval '3 days', true);
  b2 := public.party_fila_chamar(live, null);
  select user_id into s1 from public.store_bookings where id = b2;
  r := array_append(r, ('O_revezamento_chama_quem_jogou_ha_mais_tempo=' || case when b2 = b3 and s1 = u then 'ok' else 'FALHOU' end)::text);

  -- P. Não apareceu: a vez conta como gasta (u vai para o fim do revezamento).
  ok := public.party_fila_ausente(b3);
  select max(played_at) into t1 from public.party_participacoes where user_id = u and is_test and kind = 'nao_apareceu';
  b2 := public.party_fila_chamar(live, null);
  r := array_append(r, ('P_nao_apareceu_conta_a_vez=' || case when ok and t1 > now() - interval '1 minute' then 'ok' else 'FALHOU' end)::text);

  -- L. Logado não grava participação (a vez na fila não se forja pelo navegador).
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  begin
    insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
    values (u, 'jogou', 2, now() - interval '30 days', true);
    r := array_append(r, 'L_logado_grava_participacao=FALHOU(gravou)'::text);
  exception when others then
    r := array_append(r, 'L_logado_grava_participacao=ok'::text);
  end;
  reset role;

  -- S. Garantia a cada assinatura nova (migration 310), com outros três jogadores e pagamentos com data marcada.
  --    Assinatura nova é o pagamento feito sem o Battlepass pago valendo; a renovação do cartão e o Pix pago com o
  --    Battlepass valendo continuam a mesma e não abrem garantia.
  select id into u3 from public.profiles where not coalesce(is_admin, false) and id not in (u, u2) order by id limit 1;
  select id into u4 from public.profiles where not coalesce(is_admin, false) and id not in (u, u2, u3) order by id limit 1;
  select id into u5 from public.profiles where not coalesce(is_admin, false) and id not in (u, u2, u3, u4) order by id limit 1;
  if u3 is null or u4 is null or u5 is null then raise exception 'RESULTADO: sem jogadores para a garantia por assinatura'; end if;
  delete from public.subscriptions where user_id in (u3, u4, u5) and is_test;
  update public.subscriptions set status = 'cancelled' where user_id in (u3, u4, u5) and status in ('pending', 'authorized', 'paused');

  -- S1. A volta depois de vencer é assinatura nova: devolve só o pagamento da volta (o mês de 100 dias atrás fica).
  insert into public.subscriptions (user_id, status, tier, provider, is_test, started_at, next_payment_date)
  values (u3, 'authorized', 'battlepass', 'pix', true, now() - interval '100 days', now() + interval '28 days') returning id into s3;
  insert into public.subscription_payments (subscription_id, user_id, method, status, amount_cents, paid_amount_cents, period_start, period_end, paid_at, is_test)
  values (s3, u3, 'pix', 'pago', 8990, 8990, now() - interval '100 days', now() - interval '70 days', now() - interval '100 days', true),
         (s3, u3, 'pix', 'pago', 8990, 8990, now() - interval '2 days', now() + interval '28 days', now() - interval '2 days', true);
  total := public.battlepass_pedir_reembolso(u3, true);
  select count(*) filter (where status = 'reembolso_pedido' and paid_at > now() - interval '3 days')
       + 10 * count(*) filter (where status = 'pago' and paid_at < now() - interval '99 days')
    into n from public.subscription_payments where user_id = u3 and is_test;
  r := array_append(r, ('S_volta_depois_de_vencer_tem_garantia_nova=' || case when total = 8990 and n = 11 and not public.battlepass_ativo(u3, true)
    then 'ok' else 'FALHOU(' || coalesce(total::text, 'null') || ',' || n || ')' end)::text);

  -- S2. A volta depois do reembolso pela garantia também é assinatura nova: o Pix pago agora tem garantia de novo.
  insert into public.subscription_payments (subscription_id, user_id, method, amount_cents, is_test)
  values (s3, u3, 'pix', 8990, true) returning id into p4;
  st := public.battlepass_pix_confirmar(p4, 'teste-mp-310-1', 8990, '{}'::jsonb);
  total := public.battlepass_pedir_reembolso(u3, true);
  r := array_append(r, ('S_volta_depois_do_reembolso_tem_garantia_nova=' || case when st = 'pago' and total = 8990
    and exists (select 1 from public.subscription_payments where id = p4 and status = 'reembolso_pedido') then 'ok'
    else 'FALHOU(' || coalesce(st, 'null') || ',' || coalesce(total::text, 'null') || ')' end)::text);

  -- S3. O Pix pago com o Battlepass valendo continua a assinatura de 20 dias atrás: sem garantia, o acesso fica.
  insert into public.subscriptions (user_id, status, tier, provider, is_test, started_at, next_payment_date)
  values (u4, 'authorized', 'battlepass', 'pix', true, now() - interval '20 days', now() + interval '40 days') returning id into s4;
  insert into public.subscription_payments (subscription_id, user_id, method, status, amount_cents, paid_amount_cents, period_start, period_end, paid_at, is_test)
  values (s4, u4, 'pix', 'pago', 8990, 8990, now() - interval '20 days', now() + interval '10 days', now() - interval '20 days', true),
         (s4, u4, 'pix', 'pago', 8990, 8990, now() + interval '10 days', now() + interval '40 days', now() - interval '1 day', true);
  total := public.battlepass_pedir_reembolso(u4, true);
  r := array_append(r, ('S_pix_com_o_battlepass_valendo_sem_garantia_nova=' || case when total is null and public.battlepass_ativo(u4, true)
    then 'ok' else 'FALHOU(' || coalesce(total::text, 'null') || ')' end)::text);

  -- S4. A renovação do cartão continua a assinatura, mesmo cobrada 3 dias depois do fim do período (nova tentativa do
  --     Mercado Pago): sem garantia, o acesso fica.
  insert into public.subscriptions (user_id, status, tier, provider, mp_preapproval_id, is_test)
  values (u5, 'pending', 'battlepass', 'mp', 'teste-preapproval-310', true) returning id into s5;
  ok := public.battlepass_cartao_cobranca(s5, 'teste-auth-310-1', 'teste-mp-310-2', 8990, now() - interval '35 days', now() - interval '5 days', '{}'::jsonb);
  ok := public.battlepass_cartao_cobranca(s5, 'teste-auth-310-2', 'teste-mp-310-3', 8990, now() - interval '2 days', now() + interval '28 days', '{}'::jsonb) and ok;
  total := public.battlepass_pedir_reembolso(u5, true);
  r := array_append(r, ('S_renovacao_do_cartao_sem_garantia_nova=' || case when ok and total is null and public.battlepass_ativo(u5, true)
    then 'ok' else 'FALHOU(' || coalesce(total::text, 'null') || ')' end)::text);

  -- S5. A função da contratação existe e fica fechada a visitante e logado.
  r := array_append(r, ('S_contratacao_fechada=' || case
    when to_regprocedure('public.battlepass_contratacao(uuid,boolean,timestamptz)') is null then 'FALHOU(sem a função)'
    when has_function_privilege('anon', 'public.battlepass_contratacao(uuid, boolean, timestamptz)', 'EXECUTE')
      or has_function_privilege('authenticated', 'public.battlepass_contratacao(uuid, boolean, timestamptz)', 'EXECUTE') then 'FALHOU(aberta)'
    else 'ok' end)::text);

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end;
$$;
