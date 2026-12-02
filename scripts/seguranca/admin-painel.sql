-- Teste dos números do painel do admin e da auditoria de compras (migrations 208 e 230: doação convertida em
-- partidas não é venda). Monta pedidos, fila,
-- lives, visitas e salas de teste numa semana de 2001 (longe de qualquer dado real ou de e2e), confere
-- cada número contra a conta feita à mão e confere que nem o visitante nem a pessoa logada executam as
-- funções. Termina SEMPRE num erro proposital (RESULTADO: ...), então a transação inteira volta.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql.mjs nyvbfdsxjpiwgdroptdi file scripts/seguranca/admin-painel.sql
do $$
declare
  desde constant timestamptz := '2001-03-01 03:00:00+00';  -- 01/03/2001, meia-noite de Brasília
  ate constant timestamptz := '2001-03-08 03:00:00+00';    -- sete dias
  u1 uuid; u2 uuid; u3 uuid; u4 uuid; adm uuid;
  festa uuid; mentoria uuid; analise uuid;
  v_festa uuid; v_mentoria uuid; v_analise uuid;
  live uuid; sala uuid;
  a0 uuid; a1 uuid; a2 uuid; a3 uuid;
  reserva1 uuid;
  op_antes jsonb; op jsonb; vendas jsonb; comunidade jsonb; lista jsonb; c1 jsonb; c2 jsonb; c3 jsonb; c4 jsonb; cg jsonb; ca jsonb;
  r text[] := '{}';
  f text;
begin
  select id into u1 from public.profiles where not coalesce(is_admin, false) order by id limit 1;
  select id into u2 from public.profiles where not coalesce(is_admin, false) and id > u1 order by id limit 1;
  select id into u3 from public.profiles where not coalesce(is_admin, false) and id > u2 order by id limit 1;
  select id into u4 from public.profiles where not coalesce(is_admin, false) and id > u3 order by id limit 1;
  select id into adm from public.profiles where is_admin order by id limit 1;
  if u4 is null or adm is null then raise exception 'RESULTADO: faltam quatro jogadores e um admin para o teste'; end if;
  select p.id, v.id into festa, v_festa from public.store_products p join public.store_product_variants v on v.product_id = p.id where p.slug = 'vaga-na-party' order by v.display_order limit 1;
  select p.id, v.id into mentoria, v_mentoria from public.store_products p join public.store_product_variants v on v.product_id = p.id where p.slug = 'mentoria' order by v.display_order limit 1;
  select p.id, v.id into analise, v_analise from public.store_products p join public.store_product_variants v on v.product_id = p.id where p.slug = 'analise-gravada' order by v.display_order limit 1;

  op_antes := public.admin_painel_operacao(desde, ate, true);

  -- Pedidos de teste. u2 já tinha comprado na semana anterior (a0), então volta e não é novo.
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id, buyer_name, buyer_email, payment_method, status, is_test, created_at, paid_at, notified_at)
  values (festa, v_festa, 'Vaga na party da live', '1 partida', 1500, 1, u2, 'Comprador Dois', 'dois@teste.com', 'pix', 'pago', true, '2001-02-25 15:00+00', '2001-02-25 15:05+00', now())
  returning id into a0;
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id, buyer_name, buyer_email, payment_method, status, is_test, created_at, paid_at, notified_at)
  values (festa, v_festa, 'Vaga na party da live', '2 partidas', 3000, 2, u1, 'Comprador Um', 'um@teste.com', 'pix', 'pago', true, '2001-03-02 15:00+00', '2001-03-02 15:05+00', now())
  returning id into a1;
  -- Mentoria paga sem aviso entregue e sem entrega marcada: as duas pendências.
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id, buyer_name, buyer_email, payment_method, status, is_test, created_at, paid_at, paid_amount_cents)
  values (mentoria, v_mentoria, 'Mentoria 1:1', '1 hora', 14000, 1, u1, 'Comprador Um', 'um@teste.com', 'cartao', 'pago', true, '2001-03-05 13:00+00', '2001-03-05 13:01+00', 15000)
  returning id into a2;
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id, buyer_name, buyer_email, payment_method, status, is_test, created_at, paid_at, notified_at)
  values (festa, v_festa, 'Vaga na party da live', '1 partida', 1500, 1, u2, 'Comprador Dois', 'dois@teste.com', 'pix', 'pago', true, '2001-03-06 15:00+00', '2001-03-06 15:02+00', now())
  returning id into a3;
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id, buyer_name, buyer_email, payment_method, status, is_test, created_at)
  values (analise, v_analise, 'Análise gravada completa', 'Uma partida', 5000, 1, null, 'Convidado', ' Convidado@Teste.com ', 'pix', 'expirado', true, '2001-03-03 15:00+00');
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id, buyer_name, buyer_email, payment_method, status, is_test, created_at, pix_expires_at)
  values (festa, v_festa, 'Vaga na party da live', '1 partida', 1500, 1, u1, 'Comprador Um', 'um@teste.com', 'pix', 'pendente', true, '2001-03-07 15:00+00', '2100-01-01 00:00+00');
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id, buyer_name, buyer_email, payment_method, status, is_test, created_at, paid_at, notified_at)
  values (festa, v_festa, 'Vaga na party da live', '1 partida', 1500, 1, u2, 'Comprador Dois', 'dois@teste.com', 'pix', 'reembolsado', true, '2001-03-04 15:00+00', '2001-03-04 15:01+00', now());

  -- O PPA testando a loja com a própria conta: não é venda nem Pix aberto, e a auditoria marca a conta.
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id, buyer_name, buyer_email, payment_method, status, is_test, created_at, paid_at)
  values (mentoria, v_mentoria, 'Mentoria 1:1', '1 hora', 9900, 1, adm, 'Admin', 'admin@teste.com', 'pix', 'pago', true, '2001-03-03 16:00+00', '2001-03-03 16:01+00'),
         (festa, v_festa, 'Vaga na party da live', '1 partida', 1500, 1, adm, 'Admin', 'admin@teste.com', 'pix', 'pendente', true, '2001-03-03 17:00+00', '2100-01-01 00:00+00');

  -- Pix de fora (migration 210): u2 pagou 3 partidas pelo LivePix na semana anterior, e isso é compra. u4 doou na
  -- live e o PPA converteu em partidas (origem doacao, migration 213): na semana e na anterior, e isso não é venda.
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, paid_amount_cents, quantity, user_id, buyer_name, buyer_email, payment_method, status, is_test, created_at, paid_at, notified_at, details)
  values (festa, v_festa, 'Vaga na party da live', '3 partidas', 5250, 5250, 3, u2, 'Comprador Dois', 'dois@teste.com', 'pix_fora', 'pago', true, '2001-02-27 15:00+00', '2001-02-27 15:00+00', now(), '{"origem": "livepix"}'),
         (festa, v_festa, 'Vaga na party da live', '41 partidas', 50000, 50000, 41, u4, 'Doador', 'doador@teste.com', 'pix_fora', 'pago', true, '2001-03-03 18:00+00', '2001-03-03 18:00+00', now(), '{"origem": "doacao"}'),
         (festa, v_festa, 'Vaga na party da live', '8 partidas', 10000, 10000, 8, u4, 'Doador', 'doador@teste.com', 'pix_fora', 'pago', true, '2001-02-27 18:00+00', '2001-02-27 18:00+00', now(), '{"origem": "doacao"}');

  -- Visitas: três na semana, uma na anterior.
  insert into public.site_visits (session_id, path, is_test, created_at)
  values ('painel-a', '/', true, '2001-03-01 12:00+00'), ('painel-b', '/loja', true, '2001-03-02 12:00+00'),
         ('painel-c', '/loja', true, '2001-03-02 13:00+00'), ('painel-d', '/', true, '2001-02-26 12:00+00');

  -- Uma live de 150 minutos com 3 partidas e uma cancelada (não conta); a fila de u1 tem 3 partidas, jogou 1.
  insert into public.store_live_sessions (starts_at, ends_at, status, is_test, on_air_at, off_air_at, match_count)
  values ('2001-03-02 22:00+00', '2001-03-03 02:00+00', 'encerrada', true, '2001-03-02 22:00+00', '2001-03-03 00:30+00', 3)
  returning id into live;
  insert into public.store_live_sessions (starts_at, ends_at, status, is_test, on_air_at)
  values ('2001-03-04 22:00+00', '2001-03-05 02:00+00', 'cancelada', true, '2001-03-04 22:00+00');
  insert into public.store_bookings (order_id, product_id, kind, starts_at, ends_at, live_session_id, seats, status, is_test, queue_state, matches_played, user_id, source, modo)
  values (a1, festa, 'live', '2001-03-02 22:00+00', '2001-03-03 02:00+00', live, 3, 'confirmado', true, 'aguardando', 1, u1, 'pedido', 'partidas')
  returning id into reserva1;
  insert into public.store_bookings (order_id, product_id, kind, starts_at, ends_at, live_session_id, seats, status, is_test, queue_state, matches_played, user_id, source, modo)
  values (a3, festa, 'live', '2001-03-02 22:00+00', '2001-03-03 02:00+00', live, 2, 'confirmado', true, 'removido', 0, u2, 'pedido', 'partidas');
  -- u3 só ganhou cortesia: aparece na auditoria sem pedido, com o saldo.
  insert into public.store_bookings (product_id, kind, starts_at, ends_at, live_session_id, seats, status, is_test, queue_state, matches_played, user_id, source, modo)
  values (festa, 'live', '2001-03-02 22:00+00', '2001-03-03 02:00+00', live, 1, 'confirmado', true, 'aguardando', 0, u3, 'cortesia', 'partidas');
  insert into public.store_bookings (order_id, product_id, kind, starts_at, ends_at, seats, status, is_test, user_id, source, modo)
  values (a2, mentoria, 'agenda', '2100-01-02 22:00+00', '2100-01-02 23:00+00', 1, 'confirmado', true, u1, 'pedido', 'partidas');
  insert into public.party_participacoes (user_id, kind, played_at, booking_id, is_test, dota_match_id)
  values (u1, 'jogou', '2001-03-02 23:00+00', reserva1, true, 9000000001),
         (u1, 'jogou', '2001-03-02 23:40+00', null, true, 9000000002);

  -- Sala de voz: duas sessões de u1 (60 e 30 minutos).
  insert into public.voice_rooms (kind, title, owner_id, max_members, closes_at, is_test, status)
  values ('palco', 'Painel teste 2001', u1, 5, '2100-01-01 00:00+00', true, 'encerrada')
  returning id into sala;
  insert into public.voice_room_sessions (id, room_id, user_id, created_at, closed_at)
  values ('painel-teste-1', sala, u1, '2001-03-03 20:00+00', '2001-03-03 21:00+00'),
         ('painel-teste-2', sala, u1, '2001-03-04 20:00+00', '2001-03-04 20:30+00');

  vendas := public.admin_painel_vendas(desde, ate, true);
  op := public.admin_painel_operacao(desde, ate, true);
  comunidade := public.admin_painel_comunidade(desde, ate, true);
  lista := public.admin_compradores(true);

  -- Vendas: receita pelos pagos da semana (o valor pago vence o preço do pedido).
  r := array_append(r, 'V1 receita=' || case when (vendas->>'receita_cents')::int = 3000 + 15000 + 1500 then 'ok' else 'FALHOU(' || (vendas->>'receita_cents') || ')' end);
  r := array_append(r, 'V2 pedidos pagos=' || case when (vendas->>'pedidos_pagos')::int = 3 then 'ok' else 'FALHOU' end);
  r := array_append(r, 'V3 compradores e novos=' || case when (vendas->>'compradores')::int = 2 and (vendas->>'compradores_novos')::int = 1 then 'ok' else 'FALHOU(' || (vendas->>'compradores') || '/' || (vendas->>'compradores_novos') || ')' end);
  r := array_append(r, 'V4 reembolso à parte=' || case when (vendas->>'reembolsados')::int = 1 and (vendas->>'reembolsado_cents')::int = 1500 then 'ok' else 'FALHOU' end);
  r := array_append(r, 'V5 semana anterior=' || case when (vendas->'anterior'->>'receita_cents')::int = 1500 + 5250 and (vendas->'anterior'->>'pedidos_pagos')::int = 2 and (vendas->'anterior'->>'compradores')::int = 1 and (vendas->'anterior'->>'visitas')::int = 1 then 'ok' else 'FALHOU(' || (vendas->'anterior')::text || ')' end);
  r := array_append(r, 'V6 caminho visita-pedido-pago=' || case when vendas->'funil' = '{"visitas": 3, "pedidos": 6, "pagos": 4, "expirados": 1, "expirado_cents": 5000, "pendentes": 1, "cancelados": 0}'::jsonb then 'ok' else 'FALHOU(' || (vendas->'funil')::text || ')' end);
  r := array_append(r, 'V7 sete dias no dia a dia=' || case when jsonb_array_length(vendas->'por_dia') = 7
      and (select sum((d->>'receita_cents')::int) from jsonb_array_elements(vendas->'por_dia') d) = 19500
      and (select sum((d->>'visitas')::int) from jsonb_array_elements(vendas->'por_dia') d) = 3
      and vendas->'por_dia'->1->>'dia' = '2001-03-02' and (vendas->'por_dia'->1->>'receita_cents')::int = 3000 then 'ok' else 'FALHOU' end);
  r := array_append(r, 'V8 serviço que mais vendeu primeiro=' || case when vendas->'por_servico'->0->>'slug' = 'mentoria' and (vendas->'por_servico'->0->>'receita_cents')::int = 15000 then 'ok' else 'FALHOU' end);
  r := array_append(r, 'V9 party com 2 pedidos e 3 partidas=' || case when exists (select 1 from jsonb_array_elements(vendas->'por_servico') s where s->>'slug' = 'vaga-na-party' and (s->>'pedidos')::int = 2 and (s->>'unidades')::int = 3 and (s->>'receita_cents')::int = 4500) then 'ok' else 'FALHOU' end);
  r := array_append(r, 'V10 serviço sem venda aparece zerado=' || case when exists (select 1 from jsonb_array_elements(vendas->'por_servico') s where s->>'slug' = 'boost-de-mmr' and (s->>'pedidos')::int = 0 and (s->>'receita_cents')::int = 0) then 'ok' else 'FALHOU' end);
  r := array_append(r, 'V11 quem mais pagou primeiro=' || case when jsonb_array_length(vendas->'top_compradores') = 2 and vendas->'top_compradores'->0->>'user_id' = u1::text and (vendas->'top_compradores'->0->>'receita_cents')::int = 18000 then 'ok' else 'FALHOU' end);
  -- A doação fica numa linha à parte (os itens de V1 a V11 já provam que ela não entra na receita).
  r := array_append(r, 'V12 doação à parte=' || case when (vendas->>'doacoes')::int = 1 and (vendas->>'doacoes_cents')::int = 50000 then 'ok' else 'FALHOU(' || coalesce(vendas->>'doacoes', 'sem doacoes') || '/' || coalesce(vendas->>'doacoes_cents', '-') || ')' end);

  -- Operação: a fila conta saldo de agora (u1 com 2 a jogar, u3 com 1 de cortesia; u2 saiu).
  r := array_append(r, 'O1 fila agora=' || case when (op->'fila'->>'pessoas')::int - (op_antes->'fila'->>'pessoas')::int = 2 and (op->'fila'->>'partidas')::int - (op_antes->'fila'->>'partidas')::int = 3 then 'ok' else 'FALHOU' end);
  r := array_append(r, 'O2 jogadas com saldo=' || case when (op->>'jogadas')::int = 1 then 'ok' else 'FALHOU(' || (op->>'jogadas') || ')' end);
  r := array_append(r, 'O3 lives=' || case when op->'lives' = '{"quantas": 1, "minutos": 150, "partidas": 3}'::jsonb then 'ok' else 'FALHOU(' || (op->'lives')::text || ')' end);
  r := array_append(r, 'O4 venda sem aviso=' || case when (op->'pendencias'->>'sem_aviso')::int - (op_antes->'pendencias'->>'sem_aviso')::int = 1 then 'ok' else 'FALHOU' end);
  r := array_append(r, 'O5 sem entrega fora da party=' || case when (op->'pendencias'->>'sem_entrega')::int - (op_antes->'pendencias'->>'sem_entrega')::int = 1 then 'ok' else 'FALHOU' end);
  r := array_append(r, 'O6 Pix aberto=' || case when (op->'pendencias'->>'pix_aberto')::int - (op_antes->'pendencias'->>'pix_aberto')::int = 1 then 'ok' else 'FALHOU' end);
  r := array_append(r, 'O7 sessão marcada=' || case when (op->'agenda'->>'proximas')::int - (op_antes->'agenda'->>'proximas')::int = 1 then 'ok' else 'FALHOU' end);

  -- Comunidade.
  r := array_append(r, 'C1 voz=' || case when comunidade->'voz' = '{"sessoes": 2, "pessoas": 1, "minutos": 90}'::jsonb then 'ok' else 'FALHOU(' || (comunidade->'voz')::text || ')' end);
  r := array_append(r, 'C2 teto da sala=' || case when (comunidade->'uso'->>'teto_gb')::int > 0 then 'ok' else 'FALHOU' end);

  -- Auditoria: uma linha por pessoa, com tudo dela. As partidas compradas são as que a reserva da compra
  -- creditou (a1 virou 3 na fila); a compra sem reserva conta a quantidade (a0).
  select c into c1 from jsonb_array_elements(lista) c where c->>'chave' = u1::text;
  select c into c2 from jsonb_array_elements(lista) c where c->>'chave' = u2::text;
  select c into c3 from jsonb_array_elements(lista) c where c->>'chave' = u3::text;
  select c into c4 from jsonb_array_elements(lista) c where c->>'chave' = u4::text;
  select c into cg from jsonb_array_elements(lista) c where c->>'chave' = 'email:convidado@teste.com';
  select c into ca from jsonb_array_elements(lista) c where c->>'chave' = adm::text;
  r := array_append(r, 'A1 quem comprou duas vezes=' || case when (c1->>'pago_cents')::int = 18000 and (c1->>'pedidos_pagos')::int = 2 and (c1->>'pedidos')::int = 3
      and (c1->>'partidas_compradas')::int = 3 and (c1->>'partidas_jogadas')::int = 1 and (c1->>'saldo')::int = 2 then 'ok' else 'FALHOU(' || coalesce(c1::text, 'sem linha') || ')' end);
  r := array_append(r, 'A2 pedidos do mais novo ao mais velho=' || case when jsonb_array_length(c1->'lista') = 3 and c1->'lista'->0->>'status' = 'pendente' and c1->'lista'->2->>'id' = a1::text then 'ok' else 'FALHOU' end);
  r := array_append(r, 'A3 reembolso separado=' || case when (c2->>'pago_cents')::int = 3000 + 5250 and (c2->>'reembolsado_cents')::int = 1500 and (c2->>'saldo')::int = 0 and (c2->>'partidas_compradas')::int = 1 + 2 + 3 then 'ok' else 'FALHOU(' || coalesce(c2::text, 'sem linha') || ')' end);
  r := array_append(r, 'A3b Pix de fora pelo LivePix é compra=' || case when (select bool_and(not (i->>'doacao')::boolean) from jsonb_array_elements(c2->'lista') i) then 'ok' else 'FALHOU' end);
  r := array_append(r, 'A4 cortesia sem pedido=' || case when (c3->>'pedidos')::int = 0 and (c3->>'saldo')::int = 1 and c3->>'nome' is null then 'ok' else 'FALHOU(' || coalesce(c3::text, 'sem linha') || ')' end);
  r := array_append(r, 'A5 comprador sem conta pelo e-mail=' || case when cg is not null and cg->>'user_id' is null and (cg->>'pedidos')::int = 1 and (cg->>'pago_cents')::int = 0 then 'ok' else 'FALHOU' end);

  r := array_append(r, 'A7 doação fora do que pagou=' || case when (c4->>'pago_cents')::int = 0 and (c4->>'doado_cents')::int = 60000 and (c4->>'doacoes')::int = 2
      and (c4->>'pedidos_pagos')::int = 0 and (c4->>'pedidos')::int = 2 and (c4->>'partidas_compradas')::int = 0 and (c4->>'partidas_doacao')::int = 49
      and c4->>'primeira_compra' is null and (select bool_and((i->>'doacao')::boolean) from jsonb_array_elements(c4->'lista') i) then 'ok' else 'FALHOU(' || coalesce(c4::text, 'sem linha') || ')' end);

  r := array_append(r, 'A6 conta de admin marcada=' || case when (ca->>'admin')::boolean and (ca->>'pedidos')::int = 2 and not (c1->>'admin')::boolean then 'ok' else 'FALHOU' end);

  -- Ninguém do site executa: só o servidor, com a chave de serviço.
  foreach f in array array['public.admin_painel_vendas(timestamptz,timestamptz,boolean)', 'public.admin_painel_operacao(timestamptz,timestamptz,boolean)',
                           'public.admin_painel_comunidade(timestamptz,timestamptz,boolean)', 'public.admin_compradores(boolean)', 'public.admin_comprador_chave(uuid,text)'] loop
    r := array_append(r, 'S ' || split_part(split_part(f, '.', 2), '(', 1) || '=' ||
      case when not has_function_privilege('anon', f, 'execute') and not has_function_privilege('authenticated', f, 'execute')
                and has_function_privilege('service_role', f, 'execute') then 'ok' else 'FALHOU' end);
  end loop;

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
