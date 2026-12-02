-- Teste de regressão do plano anual e do bônus de Shards do Battlepass (migrations 250 e 310) e das regras de ganho que a
-- tela "Como ganhar Shards" mostra (progresso_regras). Grava assinaturas, pagamentos, partidas e um pedido de teste
-- em contas reais e termina SEMPRE num erro proposital (RESULTADO: ...): a transação inteira volta e nada fica gravado.
-- PASSA quando todos os itens dizem "=ok"; sem a 250 aplicada, para no primeiro item com FALHOU. Para provar antes de
-- aplicar, junte o SQL da 250 antes deste arquivo numa consulta só: o erro do fim desfaz a migration junto.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/battlepass-anual.sql 4 10
do $$
declare
  u uuid;
  u2 uuid;
  a uuid;
  s1 uuid;
  s2 uuid;
  s3 uuid;
  s4 uuid;
  p1 uuid;
  p2 uuid;
  p3 uuid;
  p4 uuid;
  p5 uuid;
  pid uuid;
  prod uuid;
  var uuid;
  oid_ uuid;
  st text;
  ok boolean;
  n int;
  m int;
  i int;
  total int;
  sh0 int;
  sh1 int;
  t1 timestamptz;
  t2 timestamptz;
  regras jsonb;
  bonus constant int := 1500;
  r text[] := '{}';
begin
  if to_regprocedure('public.battlepass_bonus_creditar(uuid,integer)') is null
     or to_regprocedure('public.progresso_regras()') is null then
    raise exception 'RESULTADO: 250_aplicada=FALHOU(sem as funções do bônus e das regras)';
  end if;

  -- Contas: u e u2 quaisquer (não admin); a sem XP, sem partida e sem pedido, para as regras de ganho.
  select id into u from public.profiles where not coalesce(is_admin, false) order by id limit 1;
  select id into u2 from public.profiles where not coalesce(is_admin, false) and id <> u order by id limit 1;
  select ul.user_id into a from public.user_levels ul join public.profiles p on p.id = ul.user_id
   where not coalesce(p.is_admin, false) and ul.total_xp_earned = 0 and ul.current_shards = 0 and ul.user_id not in (u, u2)
     and not exists (select 1 from public.party_participacoes pp where pp.user_id = ul.user_id)
     and not exists (select 1 from public.store_orders o where o.user_id = ul.user_id)
     and not exists (select 1 from public.progresso_extrato e where e.user_id = ul.user_id)
   order by ul.user_id limit 1;
  select p.id, v.id into prod, var from public.store_products p join public.store_product_variants v on v.product_id = p.id
   where p.slug <> 'shards' order by p.slug = 'vaga-na-party' desc, p.id limit 1;
  if u is null or u2 is null or a is null or prod is null then
    raise exception 'RESULTADO: faltam contas ou produto para testar';
  end if;
  -- Estado limpo: nenhuma assinatura de teste dos dois e nenhuma de pé no caminho do índice de uma por pessoa.
  delete from public.subscriptions where user_id in (u, u2) and is_test;
  update public.subscriptions set status = 'cancelled' where user_id in (u, u2) and status in ('pending', 'authorized', 'paused');

  -- A. Plano: nasce mensal e só aceita mensal ou anual.
  insert into public.subscriptions (user_id, status, tier, provider, is_test)
  values (u, 'pending', 'battlepass', 'pix', true) returning id into s1;
  insert into public.subscription_payments (subscription_id, user_id, method, amount_cents, is_test)
  values (s1, u, 'pix', 8990, true) returning id into p1;
  select count(*) into n from public.subscription_payments p join public.subscriptions s on s.id = p.subscription_id
   where p.id = p1 and p.plano = 'mensal' and s.plano = 'mensal';
  begin
    update public.subscription_payments set plano = 'semestral' where id = p1;
    r := array_append(r, 'A_plano_so_mensal_ou_anual=FALHOU(gravou)'::text);
  exception when check_violation then
    r := array_append(r, ('A_plano_so_mensal_ou_anual=' || case when n = 1 then 'ok' else 'FALHOU(padrão)' end)::text);
  end;
  delete from public.subscription_payments where id = p1;

  -- B. Pix anual: libera 365 dias e grava o plano na assinatura.
  insert into public.subscription_payments (subscription_id, user_id, method, amount_cents, plano, is_test)
  values (s1, u, 'pix', 89900, 'anual', true) returning id into p1;
  st := public.battlepass_pix_confirmar(p1, 'teste-anual-1', 89900, '{}'::jsonb);
  select next_payment_date into t1 from public.subscriptions where id = s1 and plano = 'anual';
  select count(*) into n from public.subscription_payments where id = p1 and status = 'pago' and period_end - period_start = interval '365 days';
  r := array_append(r, ('B_pix_anual_libera_365_dias=' || case when st = 'pago' and n = 1 and t1 between now() + interval '364 days' and now() + interval '366 days'
    and public.battlepass_ativo(u, true) then 'ok' else 'FALHOU(' || coalesce(st, 'null') || ',' || n || ')' end)::text);

  -- C. Bônus: nada antes do 8º dia (a garantia de 7 dias da assinatura nova ainda vale).
  sh0 := coalesce((select current_shards from public.user_levels where user_id = u), 0);
  n := public.battlepass_bonus_creditar(p1, bonus);
  select paid_at into t1 from public.subscription_payments where id = p1;
  r := array_append(r, ('C_bonus_nada_antes_do_8o_dia=' || case when n = 0
    and public.battlepass_bonus_vencimento(p1, 1) = t1 + interval '7 days'
    and not exists (select 1 from public.progresso_extrato e where e.origem = 'battlepass' and e.chave like p1 || ':%')
    then 'ok' else 'FALHOU(' || n || ')' end)::text);
  r := array_append(r, ('C_calendario_de_12_creditos=' || case when
    public.battlepass_bonus_vencimento(p1, 2) = (select period_start + interval '30 days' from public.subscription_payments where id = p1)
    and public.battlepass_bonus_vencimento(p1, 12) = (select period_start + interval '330 days' from public.subscription_payments where id = p1)
    and public.battlepass_bonus_vencimento(p1, 13) is null and public.battlepass_bonus_vencimento(p1, 0) is null
    then 'ok' else 'FALHOU' end)::text);

  -- D. No 8º dia cai o primeiro crédito, de 1.500 Shards e sem XP, e só ele (o segundo vence no dia 30).
  update public.subscription_payments
     set paid_at = paid_at - interval '8 days', period_start = period_start - interval '8 days', period_end = period_end - interval '8 days'
   where id = p1;
  n := public.battlepass_bonus_creditar(p1, bonus);
  sh1 := (select current_shards from public.user_levels where user_id = u);
  select count(*) into m from public.progresso_extrato e
   where e.user_id = u and e.origem = 'battlepass' and e.chave = p1 || ':1' and e.shards = bonus and e.xp = 0;
  r := array_append(r, ('D_bonus_no_8o_dia=' || case when n = 1 and m = 1 and sh1 = sh0 + bonus then 'ok'
    else 'FALHOU(' || n || ',' || m || ',' || coalesce(sh1, -1) - sh0 || ')' end)::text);

  -- E. Idempotente: creditar de novo e a rodada do cron não dão o mesmo crédito outra vez.
  n := public.battlepass_bonus_creditar(p1, bonus);
  perform public.battlepass_bonus_rodada(true, bonus, 100);
  select count(*) into m from public.progresso_extrato e where e.origem = 'battlepass' and e.chave like p1 || ':%';
  r := array_append(r, ('E_bonus_idempotente=' || case when n = 0 and m = 1 and (select current_shards from public.user_levels where user_id = u) = sh1
    then 'ok' else 'FALHOU(' || n || ',' || m || ')' end)::text);

  -- F. Um crédito por período de 30 dias: no dia 31 são 2; depois do ano, os 12, e nunca o 13º.
  update public.subscription_payments
     set paid_at = now() - interval '31 days', period_start = now() - interval '31 days', period_end = now() + interval '334 days'
   where id = p1;
  n := public.battlepass_bonus_creditar(p1, bonus);
  select count(*) into m from public.progresso_extrato e where e.origem = 'battlepass' and e.chave like p1 || ':%';
  r := array_append(r, ('F_um_credito_a_cada_30_dias=' || case when n = 1 and m = 2 then 'ok' else 'FALHOU(' || n || ',' || m || ')' end)::text);
  update public.subscription_payments
     set paid_at = now() - interval '400 days', period_start = now() - interval '400 days', period_end = now() - interval '35 days'
   where id = p1;
  n := public.battlepass_bonus_creditar(p1, bonus);
  select count(*), coalesce(sum(shards), 0) into m, total from public.progresso_extrato e where e.origem = 'battlepass' and e.chave like p1 || ':%';
  r := array_append(r, ('F_doze_creditos_no_anual=' || case when n = 10 and m = 12 and total = 12 * bonus
    and exists (select 1 from public.progresso_extrato e where e.chave = p1 || ':12' and e.descricao = 'Plano anual, 12 de 12')
    then 'ok' else 'FALHOU(' || n || ',' || m || ',' || total || ')' end)::text);

  -- G. Renovação: o Pix pago com o Battlepass valendo (um dia antes do fim do anual de p1) continua a assinatura e
  --    credita no começo do período dele, sem esperar 7 dias.
  insert into public.subscription_payments (subscription_id, user_id, method, status, amount_cents, paid_amount_cents, plano,
                                            period_start, period_end, paid_at, is_test)
  values (s1, u, 'pix', 'pago', 8990, 8990, 'mensal', now() - interval '35 days', now() - interval '5 days', now() - interval '36 days', true)
  returning id into p3;
  n := public.battlepass_bonus_creditar(p3, bonus);
  r := array_append(r, ('G_renovacao_credita_no_comeco=' || case when n = 1
    and exists (select 1 from public.progresso_extrato e where e.chave = p3 || ':1' and e.descricao = 'Plano mensal') then 'ok' else 'FALHOU(' || n || ')' end)::text);

  -- G2. A volta depois de vencer (o período de p3 acabou há 5 dias) é assinatura nova: o bônus espera o 8º dia dela.
  insert into public.subscription_payments (subscription_id, user_id, method, status, amount_cents, paid_amount_cents, plano,
                                            period_start, period_end, paid_at, is_test)
  values (s1, u, 'pix', 'pago', 8990, 8990, 'mensal', now() - interval '2 minutes', now() + interval '30 days', now() - interval '2 minutes', true)
  returning id into p5;
  n := public.battlepass_bonus_creditar(p5, bonus);
  r := array_append(r, ('G_volta_depois_de_vencer_espera_o_8o_dia=' || case when n = 0
    and public.battlepass_bonus_vencimento(p5, 1) = (select paid_at + interval '7 days' from public.subscription_payments where id = p5)
    and not exists (select 1 from public.progresso_extrato e where e.origem = 'battlepass' and e.chave like p5 || ':%')
    then 'ok' else 'FALHOU(' || n || ')' end)::text);

  -- H. Reembolso: quem pede o dinheiro de volta na garantia nunca recebe o bônus, nem depois dos 7 dias.
  insert into public.subscriptions (user_id, status, tier, provider, is_test)
  values (u2, 'pending', 'battlepass', 'pix', true) returning id into s2;
  insert into public.subscription_payments (subscription_id, user_id, method, amount_cents, plano, is_test)
  values (s2, u2, 'pix', 89900, 'anual', true) returning id into p2;
  st := public.battlepass_pix_confirmar(p2, 'teste-anual-2', 89900, '{}'::jsonb);
  total := public.battlepass_pedir_reembolso(u2, true);
  update public.subscription_payments set paid_at = paid_at - interval '40 days', period_start = period_start - interval '40 days' where id = p2;
  n := public.battlepass_bonus_creditar(p2, bonus);
  perform public.battlepass_bonus_rodada(true, bonus, 100);
  select count(*) into m from public.progresso_extrato e where e.origem = 'battlepass' and e.chave like p2 || ':%';
  r := array_append(r, ('H_garantia_devolve_inteiro_e_sem_bonus=' || case when st = 'pago' and total = 89900 and n = 0 and m = 0
    then 'ok' else 'FALHOU(' || coalesce(total::text, 'null') || ',' || n || ',' || m || ')' end)::text);
  update public.subscription_payments set status = 'reembolsado' where id = p2;
  n := public.battlepass_bonus_creditar(p2, bonus);
  update public.subscription_payments set status = 'em_revisao' where id = p2;
  n := n + public.battlepass_bonus_creditar(p2, bonus);
  update public.subscription_payments set status = 'pago' where id = p2;
  m := public.battlepass_bonus_creditar(p2, bonus);
  r := array_append(r, ('H_reembolsado_e_em_revisao_nao_creditam=' || case when n = 0 and m >= 1 then 'ok' else 'FALHOU(' || n || ',' || m || ')' end)::text);

  -- I. Cartão anual: a cobrança herda o plano e cobre 1 ano, mesmo sem a data do Mercado Pago ou com ela atrasada.
  insert into public.subscriptions (user_id, status, tier, provider, mp_preapproval_id, plano, is_test)
  values (u2, 'pending', 'battlepass', 'mp', 'teste-preapproval-anual', 'anual', true) returning id into s3;
  ok := public.battlepass_cartao_cobranca(s3, 'teste-auth-anual-1', 'teste-mp-anual-1', 89900, now(), null, '{}'::jsonb);
  select id, period_end into p4, t1 from public.subscription_payments where mp_authorized_payment_id = 'teste-auth-anual-1' and plano = 'anual';
  select next_payment_date into t2 from public.subscriptions where id = s3 and status = 'authorized';
  r := array_append(r, ('I_cartao_anual_cobre_1_ano=' || case when ok and t1 = (select paid_at from public.subscription_payments where id = p4) + interval '365 days'
    and t2 = t1 then 'ok' else 'FALHOU' end)::text);
  ok := public.battlepass_cartao_cobranca(s3, 'teste-auth-anual-2', 'teste-mp-anual-2', 89900, now(), now(), '{}'::jsonb);
  r := array_append(r, ('I_data_atrasada_nao_encurta_o_ano=' || case when ok and exists (
    select 1 from public.subscription_payments where mp_authorized_payment_id = 'teste-auth-anual-2' and period_end - period_start = interval '365 days')
    then 'ok' else 'FALHOU' end)::text);
  update public.subscriptions set status = 'cancelled' where id = s1;
  insert into public.subscriptions (user_id, status, tier, provider, mp_preapproval_id, is_test)
  values (u, 'pending', 'battlepass', 'mp', 'teste-preapproval-mensal', true) returning id into s4;
  ok := public.battlepass_cartao_cobranca(s4, 'teste-auth-mensal-1', 'teste-mp-mensal-1', 8990, now(), now(), '{}'::jsonb);
  r := array_append(r, ('I_cartao_mensal_minimo_28_dias=' || case when ok and exists (
    select 1 from public.subscription_payments where mp_authorized_payment_id = 'teste-auth-mensal-1' and plano = 'mensal'
       and period_end - period_start = interval '28 days') then 'ok' else 'FALHOU' end)::text);

  -- J. Rodada do cron: credita a cobrança vencida (paga há 10 dias, longe de qualquer garantia) e não repete na rodada
  --    seguinte.
  update public.subscription_payments set paid_at = now() - interval '10 days', period_start = now() - interval '10 days' where id = p4;
  perform public.battlepass_bonus_rodada(true, bonus, 100);
  select count(*) into n from public.progresso_extrato e where e.chave = p4 || ':1' and e.shards = bonus;
  perform public.battlepass_bonus_rodada(true, bonus, 100);
  select count(*) into m from public.progresso_extrato e where e.chave like p4 || ':%';
  r := array_append(r, ('J_rodada_credita_uma_vez=' || case when n = 1 and m = 1 then 'ok' else 'FALHOU(' || n || ',' || m || ')' end)::text);

  -- K. Funções fechadas a visitante e logado.
  select not (
    has_function_privilege('anon', 'public.battlepass_bonus_rodada(boolean, integer, integer)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_bonus_rodada(boolean, integer, integer)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_bonus_creditar(uuid, integer)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_bonus_vencimento(uuid, integer)', 'EXECUTE')
    or has_function_privilege('anon', 'public.progresso_regras()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.progresso_regras()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_pix_confirmar(uuid, text, integer, jsonb)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.battlepass_cartao_cobranca(uuid, text, text, integer, timestamptz, timestamptz, jsonb)', 'EXECUTE')
  ) into ok;
  r := array_append(r, ('K_funcoes_fechadas=' || case when ok then 'ok' else 'FALHOU' end)::text);

  -- L. As regras que a tela mostra são as que o banco credita: partida, marcos, níveis e compra.
  regras := public.progresso_regras();
  insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
  values (a, 'jogou', 900000000101, now() - interval '20 hours', false) returning id into pid;
  select count(*) into n from public.progresso_extrato e
   where e.origem = 'party' and e.chave = pid::text and e.xp = (regras->'party'->>'xp')::int and e.shards = (regras->'party'->>'shards')::int;
  select count(*) into m from public.progresso_extrato e
   where e.origem = 'marco' and e.chave = a || ':primeira_partida' and e.shards = (regras->'marcos'->0->>'shards')::int
     and (regras->'marcos'->0->>'partidas')::int = 1;
  r := array_append(r, ('L_regra_da_partida_bate=' || case when n = 1 then 'ok' else 'FALHOU' end)::text);
  r := array_append(r, ('L_regra_da_primeira_partida_bate=' || case when m = 1 then 'ok' else 'FALHOU' end)::text);
  for i in 1..9 loop
    insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, is_test)
    values (a, 'jogou', 900000000110 + i, now() - interval '18 hours' + make_interval(mins => i), false);
  end loop;
  select count(*) into m from public.progresso_extrato e
   where e.origem = 'marco' and e.chave = a || ':dez_partidas' and e.shards = (regras->'marcos'->1->>'shards')::int
     and (regras->'marcos'->1->>'partidas')::int = 10;
  r := array_append(r, ('L_regra_da_decima_partida_bate=' || case when m = 1 then 'ok' else 'FALHOU' end)::text);
  -- Cada nível que as 10 partidas pagaram dá o que a tabela da tela diz.
  select count(*), count(*) filter (where e.shards = (
           select (x->>'shards')::int from jsonb_array_elements(regras->'niveis') x where (x->>'nivel')::int = e.nivel))
    into n, m
    from public.progresso_extrato e where e.user_id = a and e.origem = 'nivel';
  r := array_append(r, ('L_regra_dos_niveis_bate=' || case when n >= 2 and m = n
    and jsonb_array_length(regras->'niveis') = (select count(*) from public.level_thresholds where level between 2 and 30)
    then 'ok' else 'FALHOU(' || n || ',' || m || ')' end)::text);
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
                                   buyer_name, buyer_email, buyer_whatsapp, payment_method, status, is_test)
  values (prod, var, 'Teste das regras', 'Teste', 3750, a, 'Teste', 'teste@regras.invalid', '5531999999999', 'pix', 'pendente', false)
  returning id into oid_;
  update public.store_orders set status = 'pago', paid_at = now() where id = oid_;
  select count(*) into n from public.progresso_extrato e
   where e.origem = 'compra' and e.chave = oid_::text and e.shards = 0 and e.xp = 37 * (regras->'compra'->>'xp_por_real')::int;
  r := array_append(r, ('L_regra_da_compra_bate=' || case when n = 1 then 'ok' else 'FALHOU' end)::text);

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end;
$$;
