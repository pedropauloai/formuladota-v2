-- Teste de regressão das regras da fila da party (migrations 174 a 179, 194, 203 a 206, 210, 212 e 213). Abre uma live de teste,
-- reserva, paga, chama, joga, pula, muda o saldo e encerra, e termina SEMPRE num erro proposital
-- (RESULTADO: ...), então a transação inteira volta e nada fica gravado.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql.mjs nyvbfdsxjpiwgdroptdi file scripts/seguranca/fila-da-party.sql
do $$
declare
  u uuid;
  u2 uuid;
  prod uuid;
  var uuid;
  live uuid;
  o1 uuid;
  o2 uuid;
  o3 uuid;
  o4 uuid;
  o5 uuid;
  o6 uuid;
  b1 uuid;
  b2 uuid;
  b3 uuid;
  b4 uuid;
  b5 uuid;
  b6 uuid;
  o7 uuid;
  o8 uuid;
  o9 uuid;
  o10 uuid;
  b7 uuid;
  b8 uuid;
  b9 uuid;
  fila uuid;
  live2 uuid;
  live3 uuid;
  u3 uuid;
  u4 uuid;
  o11 uuid;
  o12 uuid;
  o13 uuid;
  o14 uuid;
  d1 uuid;
  d2 uuid;
  d3 uuid;
  d4 uuid;
  live4 uuid;
  o15 uuid;
  o16 uuid;
  o17 uuid;
  e1 uuid;
  e2 uuid;
  e3 uuid;
  n0 int;
  n1 int;
  n2 int;
  us uuid;
  un uuid;
  c1 uuid;
  us2 uuid;
  m1 uuid;
  m2 uuid;
  m3 uuid;
  o18 uuid;
  live5 uuid;
  nl int;
  adm uuid;
  pf uuid;
  pfn int;
  v2 uuid;
  v uuid;
  st text;
  st2 text;
  n int;
  t1 timestamptz;
  t2 timestamptz;
  hold timestamptz := now() + interval '35 minutes';
  r text[] := '{}';
begin
  select id into u from public.profiles where not coalesce(is_admin, false) order by id limit 1;
  select id into u2 from public.profiles where not coalesce(is_admin, false) and id <> u order by id limit 1;
  select p.id, pv.id into prod, var
  from public.store_products p
  join public.store_product_variants pv on pv.product_id = p.id
  where p.slug = 'vaga-na-party'
  limit 1;
  if u is null or prod is null then raise exception 'RESULTADO: sem usuário ou produto de teste'; end if;
  -- Os casos A a AF testam a vaga por partida; a vaga do dia (migration 194) vem nos casos AG em diante.
  begin
    update public.store_products set party_mode = 'partidas' where id = prod;
  exception when undefined_column then
    null;
  end;

  -- A. Pedido da fila sem WhatsApp: o Pedro convida pela Steam.
  begin
    insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
      buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
    values (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true)
    returning id into o1;
    r := array_append(r, 'A_pedido_sem_whatsapp=ok'::text);
  exception when others then
    r := array_append(r, ('A_pedido_sem_whatsapp=FALHOU(' || sqlerrm || ')')::text);
    raise exception 'RESULTADO: %', array_to_string(r, ' ');
  end;
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
    buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
  values (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true),
         (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true),
         (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true),
         (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true),
         (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true);
  select id into o2 from public.store_orders where is_test and id <> o1 and buyer_name = 'Teste da fila' order by created_at, id limit 1;
  select id into o3 from public.store_orders where is_test and id not in (o1, o2) and buyer_name = 'Teste da fila' order by created_at, id limit 1;
  select id into o4 from public.store_orders where is_test and id not in (o1, o2, o3) and buyer_name = 'Teste da fila' order by created_at, id limit 1;
  select id into o5 from public.store_orders where is_test and id not in (o1, o2, o3, o4) and buyer_name = 'Teste da fila' order by created_at, id limit 1;
  select id into o6 from public.store_orders where is_test and id not in (o1, o2, o3, o4, o5) and buyer_name = 'Teste da fila' order by created_at, id limit 1;

  -- Estado limpo: nenhuma live de teste no ar nem marcada por perto.
  begin
    update public.store_live_sessions set status = 'encerrada' where is_test and status = 'ao_vivo';
    update public.store_live_sessions set status = 'cancelada' where is_test and status = 'marcada';
  exception when others then
    r := array_append(r, ('estado_limpo=FALHOU(' || sqlerrm || ')')::text);
    raise exception 'RESULTADO: %', array_to_string(r, ' ');
  end;

  -- B. Abrir a live de teste: sem live marcada por perto, nasce uma agora (fila de 2, party de 1).
  begin
    live := public.party_fila_abrir_live(true, 2, 1, null);
    select status into st from public.store_live_sessions where id = live;
    r := array_append(r, (case when st = 'ao_vivo' then 'B_abrir_live=ok' else 'B_abrir_live=FALHOU(' || coalesce(st, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('B_abrir_live=FALHOU(' || sqlerrm || ')')::text);
    raise exception 'RESULTADO: %', array_to_string(r, ' ');
  end;

  -- C. Reserva na live que já está no ar (a reserva antiga recusa live começada).
  b1 := public.store_reservar_fila(o1, prod, 1, hold, true);
  r := array_append(r, (case when b1 is not null then 'C_reserva_na_live_no_ar=ok' else 'C_reserva_na_live_no_ar=FALHOU(null)' end)::text);

  -- D. A compra por partida não tem lotação (migration 203): mais 2 partidas cabem com a fila "cheia".
  v := public.store_reservar_fila(o2, prod, 2, hold, true);
  r := array_append(r, (case when v is not null then 'D_compra_sem_lotacao=ok' else 'D_compra_sem_lotacao=FALHOU(null)' end)::text);
  delete from public.store_bookings where id = v;
  b2 := public.store_reservar_fila(o2, prod, 1, hold, true);

  -- E. Reserva ainda não paga fica fora da fila.
  select queue_state into st from public.store_bookings where id = b2;
  r := array_append(r, (case when st is null then 'E_sem_pagamento_fora_da_fila=ok' else 'E_sem_pagamento_fora_da_fila=FALHOU(' || st || ')' end)::text);

  -- F. Pagamento confirmado entra na fila, na ordem do pagamento.
  update public.store_bookings set status = 'confirmado', hold_until = null where id = b1;
  update public.store_bookings set status = 'confirmado', hold_until = null where id = b2;
  select queue_state, queued_at into st, t1 from public.store_bookings where id = b1;
  select queue_state, queued_at into st2, t2 from public.store_bookings where id = b2;
  r := array_append(r, (case when st = 'aguardando' and st2 = 'aguardando' and t1 < t2
    then 'F_pago_entra_na_fila=ok' else 'F_pago_entra_na_fila=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(st2, 'null') || ')' end)::text);

  -- G. Chamar o próximo leva o primeiro pago para a party.
  v := public.party_fila_chamar(live, null);
  select queue_state into st from public.store_bookings where id = b1;
  r := array_append(r, (case when v = b1 and st = 'na_party' then 'G_chamar_o_proximo=ok' else 'G_chamar_o_proximo=FALHOU(' || coalesce(st, 'null') || ')' end)::text);

  -- H. Party cheia (1 lugar por partida no teste): ninguém mais entra.
  v := public.party_fila_chamar(live, null);
  r := array_append(r, (case when v is null then 'H_party_cheia=ok' else 'H_party_cheia=FALHOU(chamou)' end)::text);

  -- I. Jogou a única partida comprada: concluído, e a reserva fecha.
  st := public.party_fila_jogou(b1);
  select status into st2 from public.store_bookings where id = b1;
  r := array_append(r, (case when st = 'concluido' and st2 = 'concluido' then 'I_jogou=ok' else 'I_jogou=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(st2, 'null') || ')' end)::text);

  -- J. A venda continua depois da partida.
  b3 := public.store_reservar_fila(o3, prod, 1, hold, true);
  r := array_append(r, (case when b3 is not null then 'J_vaga_volta_a_venda=ok' else 'J_vaga_volta_a_venda=FALHOU(null)' end)::text);
  update public.store_bookings set status = 'confirmado', hold_until = null where id = b3;

  -- K. Não apareceu: volta para o fim da fila, atrás de quem pagou depois.
  v := public.party_fila_chamar(live, null);
  perform public.party_fila_ausente(b2);
  select queue_state, queued_at, no_shows into st, t2, n from public.store_bookings where id = b2;
  select queued_at into t1 from public.store_bookings where id = b3;
  r := array_append(r, (case when v = b2 and st = 'aguardando' and n = 1 and t2 > t1
    then 'K_nao_apareceu_vai_pro_fim=ok' else 'K_nao_apareceu_vai_pro_fim=FALHOU(' || coalesce(st, 'null') || ')' end)::text);

  -- L. Encerrar a live devolve quem estava na party para a fila.
  v := public.party_fila_chamar(live, null);
  -- FE1. Fila eterna (migration 205): não existe sair, voltar nem tirar da fila; a saída é o saldo acabar.
  r := array_append(r, (case when to_regprocedure('public.party_fila_sair(uuid, uuid)') is null
      and to_regprocedure('public.party_fila_voltar(uuid, boolean)') is null
      and to_regprocedure('public.party_fila_remover(uuid)') is null
    then 'FE1_sem_sair_voltar_nem_tirar=ok' else 'FE1_sem_sair_voltar_nem_tirar=FALHOU' end)::text);
  perform public.party_fila_encerrar_live(live);
  select queue_state into st from public.store_bookings where id = b3;
  select status into st2 from public.store_live_sessions where id = live;
  r := array_append(r, (case when v = b3 and st = 'aguardando' and st2 = 'encerrada'
    then 'L_encerrar_devolve_a_party=ok' else 'L_encerrar_devolve_a_party=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(st2, 'null') || ')' end)::text);

  -- FE2. Sem o estado "pausado" (migration 205): ninguém com saldo fica fora da fila.
  begin
    update public.store_bookings set queue_state = 'pausado' where id = b3;
    r := array_append(r, 'FE2_sem_estado_pausado=FALHOU(gravou)'::text);
  exception when check_violation then
    r := array_append(r, 'FE2_sem_estado_pausado=ok'::text);
  when others then
    r := array_append(r, ('FE2_sem_estado_pausado=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- R. A compra entra na fila e fica nela até o saldo acabar: ninguém tira (migration 205).
  begin
    update public.store_live_sessions set status = 'ao_vivo', party_seats = 3 where id = live;
    b4 := public.store_reservar_fila(o4, prod, 1, null, true);
    select queue_state, queue_exit into st, st2 from public.store_bookings where id = b4;
    r := array_append(r, (case when st = 'aguardando' and st2 is null then 'R_compra_fica_na_fila=ok' else 'R_compra_fica_na_fila=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(st2, 'null') || ')' end)::text);
    update public.store_live_sessions set status = 'encerrada' where id = live;
  exception when others then
    r := array_append(r, ('R_compra_fica_na_fila=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- M. Uma live no ar por vez.
  begin
    insert into public.store_live_sessions (starts_at, ends_at, status, is_test) values (now(), now() + interval '1 hour', 'ao_vivo', true);
    insert into public.store_live_sessions (starts_at, ends_at, status, is_test) values (now(), now() + interval '1 hour', 'ao_vivo', true);
    r := array_append(r, 'M_uma_live_no_ar=FALHOU(gravou duas)'::text);
  exception when unique_violation then
    r := array_append(r, 'M_uma_live_no_ar=ok'::text);
  end;

  -- N. Pedido cancelado sai da fila.
  update public.store_bookings set status = 'cancelado' where id = b2;
  select queue_state, queue_exit into st, st2 from public.store_bookings where id = b2;
  r := array_append(r, (case when st = 'removido' and st2 = 'cancelado' then 'N_cancelado_sai_da_fila=ok' else 'N_cancelado_sai_da_fila=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(st2, 'null') || ')' end)::text);

  -- S. Uma vaga por pessoa na party: com duas compras na fila, a segunda espera a primeira terminar.
  begin
    -- As compras dos casos anteriores saem da fila, para o caso começar só com as duas novas (antes da 205,
    -- o roteiro do teste as tirava pelo "sair" e pelo "tirar da fila").
    update public.store_bookings set queue_state = 'removido', queue_exit = 'tirado', finished_at = now() where id in (b3, b4);
    update public.store_live_sessions set status = 'ao_vivo', party_seats = 10, seats_per_match = 2 where id = live;
    b5 := public.store_reservar_fila(o5, prod, 1, null, true);
    b6 := public.store_reservar_fila(o6, prod, 1, null, true);
    v := public.party_fila_chamar(live, null);
    v2 := public.party_fila_chamar(live, null);
    r := array_append(r, (case when v = b5 and v2 is null then 'S_uma_vaga_por_pessoa_na_party=ok' else 'S_uma_vaga_por_pessoa_na_party=FALHOU(' || coalesce(v::text, 'null') || ',' || coalesce(v2::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('S_uma_vaga_por_pessoa_na_party=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- T. "Partida terminou" conta uma vez só: o segundo toque com o mesmo número não desconta de novo.
  begin
    n := public.party_fila_partida_terminou(live, 0);
    perform public.party_fila_partida_terminou(live, 0);
    select matches_played, queue_state into n, st from public.store_bookings where id = b5;
    r := array_append(r, (case when n = 1 and st = 'concluido' and (select match_count from public.store_live_sessions where id = live) = 1
      then 'T_partida_terminou_uma_vez=ok' else 'T_partida_terminou_uma_vez=FALHOU(' || n || ',' || coalesce(st, 'null') || ')' end)::text);
    -- A pessoa segue na party pela outra compra com saldo, a b6.
    select count(*)::text into st from public.store_bookings where user_id = u and is_test and queue_state = 'na_party' and id <> b5;
    r := array_append(r, (case when st = '1' then 'T2_segunda_compra_continua_na_party=ok' else 'T2_segunda_compra_continua_na_party=FALHOU(' || coalesce(st, 'null') || ' na party)' end)::text);
    update public.store_live_sessions set status = 'encerrada' where id = live;
  exception when others then
    r := array_append(r, ('T_partida_terminou_uma_vez=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- Fila sempre aberta (migration 177, pedido do Pedro em 19/11/2026): sem live no ar nem marcada,
  -- a vaga vende na fila aberta, e quem compra joga na próxima live que o Pedro abrir.
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
    buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
  values (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true)
  returning id into o7;
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
    buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
  values (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u2, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true)
  returning id into o8;
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
    buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
  values (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u2, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true)
  returning id into o9;
  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
    buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
  values (prod, var, 'Vaga na party da live', 'Por partida', 2500, 1, u2, 'Teste da fila', 'teste.fila@formuladota.com.br', null, 'pix', true)
  returning id into o10;

  -- U. Sem live no ar nem marcada, a fila da party é a fila aberta.
  begin
    fila := public.party_fila_live_atual(true);
    select status into st from public.store_live_sessions where id = fila;
    r := array_append(r, (case when st = 'fila' then 'U_fila_aberta_sem_live=ok' else 'U_fila_aberta_sem_live=FALHOU(' || coalesce(st, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('U_fila_aberta_sem_live=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- W. A compra por partida não ocupa a lotação da fila aberta (migration 203).
  begin
    n1 := public.party_fila_ocupacao(fila);
    update public.store_live_sessions set status = 'ao_vivo' where id = live;
    b7 := public.store_reservar_fila(o7, prod, 1, null, true);
    update public.store_live_sessions set status = 'encerrada' where id = live;
    n2 := public.party_fila_ocupacao(fila);
    r := array_append(r, (case when b7 is not null and n2 = n1 then 'W_compra_nao_ocupa_lotacao=ok'
      else 'W_compra_nao_ocupa_lotacao=FALHOU(' || coalesce(n1::text, 'null') || ',' || coalesce(n2::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('W_compra_nao_ocupa_lotacao=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- V. Compra fora da live reserva na fila aberta, e passa do tamanho dela (sem lotação, migration 203).
  begin
    update public.store_live_sessions set party_seats = n2 + 2 where id = fila;
    b8 := public.store_reservar_fila(o8, prod, 1, hold, true);
    b9 := public.store_reservar_fila(o9, prod, 1, hold, true);
    v := public.store_reservar_fila(o10, prod, 1, hold, true);
    select live_session_id into v2 from public.store_bookings where id = b8;
    r := array_append(r, (case when b8 is not null and b9 is not null and v is not null and v2 = fila then 'V_vende_na_fila_aberta=ok'
      else 'V_vende_na_fila_aberta=FALHOU(' || coalesce(b8::text, 'null') || ',' || coalesce(v::text, 'null') || ')' end)::text);
    update public.store_bookings set status = 'confirmado', hold_until = null where id = b8;
  exception when others then
    r := array_append(r, ('V_vende_na_fila_aberta=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- X. Sem live no ar, ninguém é chamado e a fila aberta não se encerra.
  begin
    v := public.party_fila_chamar(fila, null);
    r := array_append(r, (case when v is null and not public.party_fila_encerrar_live(fila)
      and (select status from public.store_live_sessions where id = fila) = 'fila'
      then 'X_sem_live_ninguem_e_chamado=ok' else 'X_sem_live_ninguem_e_chamado=FALHOU' end)::text);
  exception when others then
    r := array_append(r, ('X_sem_live_ninguem_e_chamado=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- Y. Abrir a live: ela herda o tamanho da fila aberta, e a fila aberta continua de pé.
  begin
    live2 := public.party_fila_abrir_live(true, null, 2, null);
    select party_seats into n from public.store_live_sessions where id = live2;
    r := array_append(r, (case when live2 is distinct from fila and n = n2 + 2
      and (select status from public.store_live_sessions where id = fila) = 'fila'
      then 'Y_abrir_herda_a_fila_aberta=ok' else 'Y_abrir_herda_a_fila_aberta=FALHOU(' || coalesce(n::text, 'null') || ')' end)::text);
    -- Y2. Quem comprou fora da live está na fila dela.
    v := public.party_fila_chamar(live2, b8);
    r := array_append(r, (case when v = b8 then 'Y2_quem_comprou_fora_joga_na_live=ok' else 'Y2_quem_comprou_fora_joga_na_live=FALHOU(' || coalesce(v::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('Y_abrir_herda_a_fila_aberta=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- Z. Encerrada a live, a fila aberta volta a vender, e quem estava na party volta para a frente da fila.
  begin
    perform public.party_fila_encerrar_live(live2);
    select queue_state into st from public.store_bookings where id = b8;
    r := array_append(r, (case when public.party_fila_live_atual(true) = fila and st = 'aguardando'
      then 'Z_fila_aberta_volta_depois_da_live=ok' else 'Z_fila_aberta_volta_depois_da_live=FALHOU(' || coalesce(st, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('Z_fila_aberta_volta_depois_da_live=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- Z2. Uma fila aberta só em cada ambiente (produção e teste).
  begin
    insert into public.store_live_sessions (starts_at, ends_at, status, is_test) values ('2026-01-01 00:00-03', '2026-01-01 00:01-03', 'fila', true);
    r := array_append(r, 'Z2_uma_fila_aberta=FALHOU(gravou duas)'::text);
  exception when unique_violation then
    r := array_append(r, 'Z2_uma_fila_aberta=ok'::text);
  when check_violation then
    r := array_append(r, 'Z2_uma_fila_aberta=FALHOU(sem estado fila)'::text);
  end;

  -- Cortesia do Pedro (migration 178): pôr alguém na fila sem pagamento e ajustar as partidas.
  select s.user_id into us from public.steam_links s join public.profiles p on p.id = s.user_id
   where not coalesce(p.is_admin, false) order by s.user_id limit 1;
  select p.id into un from public.profiles p
   where not coalesce(p.is_admin, false) and not exists (select 1 from public.steam_links s where s.user_id = p.id)
   order by p.id limit 1;

  -- AA. Cortesia entra na fila sem pedido, com as partidas escolhidas, e não ocupa a vaga à venda.
  begin
    n1 := public.party_fila_ocupacao(public.party_fila_live_atual(true));
    c1 := public.party_fila_adicionar_cortesia(us, 2, true);
    select queue_state, source, seats into st, st2, n from public.store_bookings where id = c1 and order_id is null;
    r := array_append(r, (case when st = 'aguardando' and st2 = 'cortesia' and n = 2
      and public.party_fila_ocupacao(public.party_fila_live_atual(true)) = n1
      then 'AA_cortesia_entra_sem_pagar=ok' else 'AA_cortesia_entra_sem_pagar=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(st2, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AA_cortesia_entra_sem_pagar=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AB. Cortesia de novo para quem já tem cortesia na fila soma as partidas na mesma entrada.
  begin
    v := public.party_fila_adicionar_cortesia(us, 1, true);
    select seats into n from public.store_bookings where id = c1;
    r := array_append(r, (case when v = c1 and n = 3 then 'AB_cortesia_soma=ok' else 'AB_cortesia_soma=FALHOU(' || coalesce(n::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AB_cortesia_soma=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AC. Ajustar partidas: soma e tira, sem ficar abaixo do que falta jogar (mínimo 1) nem acima de 20.
  begin
    n := public.party_fila_ajustar_partidas(c1, -2);
    n1 := public.party_fila_ajustar_partidas(c1, -1);
    n2 := public.party_fila_ajustar_partidas(c1, 25);
    r := array_append(r, (case when n = 1 and n1 is null and n2 is null and (select seats from public.store_bookings where id = c1) = 1
      then 'AC_ajustar_partidas=ok' else 'AC_ajustar_partidas=FALHOU(' || coalesce(n::text, 'null') || ',' || coalesce(n1::text, 'null') || ',' || coalesce(n2::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AC_ajustar_partidas=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AD. Ajustar vale para compra paga também; fora da fila não muda nada.
  begin
    n := public.party_fila_ajustar_partidas(b8, 1);
    n1 := public.party_fila_ajustar_partidas(b1, 1);
    r := array_append(r, (case when n = 2 and n1 is null then 'AD_ajustar_compra_paga=ok' else 'AD_ajustar_compra_paga=FALHOU(' || coalesce(n::text, 'null') || ',' || coalesce(n1::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AD_ajustar_compra_paga=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AE. Sem Steam vinculada não entra (o convite sai pelo ID do Dota); partidas fora de 1 a 20, também não.
  begin
    r := array_append(r, (case when public.party_fila_adicionar_cortesia(un, 1, true) is null
      and public.party_fila_adicionar_cortesia(us, 0, true) is null
      then 'AE_cortesia_exige_steam=ok' else 'AE_cortesia_exige_steam=FALHOU' end)::text);
  exception when others then
    r := array_append(r, ('AE_cortesia_exige_steam=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AF. Tirar da party (migration 179): volta para a fila no mesmo lugar, sem falta e sem gastar a vez.
  begin
    update public.store_live_sessions set status = 'ao_vivo' where id = live2;
    select queued_at into t1 from public.store_bookings where id = c1;
    v := public.party_fila_chamar(live2, c1);
    n1 := (select count(*) from public.party_participacoes where booking_id = c1);
    -- Cada chamada numa instrução própria: na mesma instrução, a leitura veria a linha de antes.
    st := case when public.party_fila_tirar_da_party(c1) then 'tirou' else 'nao tirou' end;
    st2 := case when public.party_fila_tirar_da_party(c1) then 'tirou de novo' else 'ok' end;
    r := array_append(r, (case when v = c1 and st = 'tirou' and st2 = 'ok'
      and (select queue_state = 'aguardando' and no_shows = 0 and called_at is null and queued_at = t1 from public.store_bookings where id = c1)
      and (select count(*) from public.party_participacoes where booking_id = c1) = n1
      then 'AF_tirar_da_party_sem_perder_a_vez=ok' else 'AF_tirar_da_party_sem_perder_a_vez=FALHOU(' || coalesce(v::text, 'null') || ')' end)::text);
    update public.store_live_sessions set status = 'encerrada' where id = live2;
  exception when others then
    r := array_append(r, ('AF_tirar_da_party_sem_perder_a_vez=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- Vaga do dia (migration 194): R$ 25 pela live do dia, no revezamento. Fila de teste limpa e dois
  -- jogadores que nunca jogaram na party de teste, para a ordem não depender de quem já jogou.
  select id into u3 from public.profiles p where not coalesce(p.is_admin, false) and p.id not in (u, u2)
     and not exists (select 1 from public.party_participacoes pp where pp.user_id = p.id and pp.is_test) order by p.id limit 1;
  select id into u4 from public.profiles p where not coalesce(p.is_admin, false) and p.id not in (u, u2, u3)
     and not exists (select 1 from public.party_participacoes pp where pp.user_id = p.id and pp.is_test) order by p.id limit 1;
  begin
    update public.store_products set party_mode = 'dia' where id = prod;
    update public.store_bookings set queue_state = 'removido' where is_test and queue_state in ('aguardando', 'na_party');
    update public.store_live_sessions set status = 'encerrada' where is_test and status = 'ao_vivo';
    live3 := public.party_fila_abrir_live(true, 20, 2, null);
    -- O que já ocupa a lotação antes da vaga do dia (a reserva segurada do caso V conta na fila aberta).
    n0 := public.party_fila_ocupacao(live3);
    insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
      buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
    values (prod, var, 'Vaga na party da live', 'Vaga do dia', 2500, 1, u, 'Teste do dia', 'teste.fila@formuladota.com.br', null, 'pix', true)
    returning id into o11;
    insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
      buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
    values (prod, var, 'Vaga na party da live', 'Vaga do dia', 2500, 1, u2, 'Teste do dia', 'teste.fila@formuladota.com.br', null, 'pix', true)
    returning id into o12;
    insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
      buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
    values (prod, var, 'Vaga na party da live', 'Vaga do dia', 2500, 1, u3, 'Teste do dia', 'teste.fila@formuladota.com.br', null, 'pix', true)
    returning id into o13;
    insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
      buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
    values (prod, var, 'Vaga na party da live', 'Vaga do dia', 2500, 1, u4, 'Teste do dia', 'teste.fila@formuladota.com.br', null, 'pix', true)
    returning id into o14;
  exception when others then
    r := array_append(r, ('vaga_do_dia_preparo=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AG. A vaga do dia é uma por compra e nasce no modo do dia.
  begin
    v := public.store_reservar_fila(o11, prod, 2, null, true);
    d1 := public.store_reservar_fila(o11, prod, 1, null, true);
    d2 := public.store_reservar_fila(o12, prod, 1, null, true);
    select modo into st from public.store_bookings where id = d1;
    r := array_append(r, (case when v is null and d1 is not null and d2 is not null and st = 'dia'
      then 'AG_vaga_do_dia_uma_por_compra=ok' else 'AG_vaga_do_dia_uma_por_compra=FALHOU(' || coalesce(v::text, 'null') || ',' || coalesce(st, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AG_vaga_do_dia_uma_por_compra=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AH. A vaga do dia ocupa a lotação até jogar a primeira partida; AI. sem ninguém esperando, quem
  --     jogou continua na party para a próxima partida, sem convite de novo.
  begin
    n1 := public.party_fila_ocupacao(live3);
    perform public.party_fila_chamar(live3, d1);
    perform public.party_fila_chamar(live3, d2);
    n := public.party_fila_partida_terminou(live3, 0);
    n2 := public.party_fila_ocupacao(live3);
    r := array_append(r, (case when n1 = n0 + 2 and n2 = n0
      then 'AH_vaga_do_dia_ocupa_ate_jogar=ok' else 'AH_vaga_do_dia_ocupa_ate_jogar=FALHOU(' || coalesce(n0::text, 'null') || ',' || coalesce(n1::text, 'null') || ',' || coalesce(n2::text, 'null') || ')' end)::text);
    select count(*) into n from public.store_bookings where id in (d1, d2) and queue_state = 'na_party' and matches_played = 1;
    r := array_append(r, (case when n = 2 then 'AI_sem_fila_continua_na_party=ok' else 'AI_sem_fila_continua_na_party=FALHOU(' || n || ')' end)::text);
  exception when others then
    r := array_append(r, ('AH_vaga_do_dia_ocupa_ate_jogar=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AJ. Chegou quem ainda não jogou: depois da partida, um lugar abre para ele (cede quem entrou depois
  --     na fila, com o mesmo número de partidas), e quem chegou é chamado antes de quem acabou de jogar.
  begin
    d3 := public.store_reservar_fila(o13, prod, 1, null, true);
    n := public.party_fila_partida_terminou(live3, 1);
    select queue_state into st from public.store_bookings where id = d1;
    select queue_state into st2 from public.store_bookings where id = d2;
    v := public.party_fila_chamar(live3, null);
    r := array_append(r, (case when st = 'na_party' and st2 = 'aguardando' and v = d3
      then 'AJ_revezamento_abre_lugar=ok' else 'AJ_revezamento_abre_lugar=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(st2, 'null') || ',' || coalesce(v::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AJ_revezamento_abre_lugar=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AK. A vaga do dia não tem saldo de partidas para somar ou tirar. Confere antes que d1 é mesmo uma
  --     vaga do dia: sem ela, o ajuste devolveria nulo por não achar a reserva, e o caso passaria à toa.
  begin
    select modo into st from public.store_bookings where id = d1;
    r := array_append(r, (case when st = 'dia' and public.party_fila_ajustar_partidas(d1, 1) is null
      then 'AK_vaga_do_dia_sem_saldo=ok' else 'AK_vaga_do_dia_sem_saldo=FALHOU(' || coalesce(st, 'sem vaga do dia') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AK_vaga_do_dia_sem_saldo=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AL. Fim da live: a vaga do dia que jogou termina; a que ainda não jogou (na party ou na fila)
  --     passa para a próxima live.
  begin
    d4 := public.store_reservar_fila(o14, prod, 1, null, true);
    perform public.party_fila_encerrar_live(live3);
    select count(*) into n from public.store_bookings where id in (d1, d2) and queue_state = 'concluido';
    select count(*) into n1 from public.store_bookings where id in (d3, d4) and queue_state = 'aguardando' and matches_played = 0;
    r := array_append(r, (case when n = 2 and n1 = 2
      then 'AL_fim_da_live_termina_quem_jogou=ok' else 'AL_fim_da_live_termina_quem_jogou=FALHOU(' || n || ',' || n1 || ')' end)::text);
  exception when others then
    r := array_append(r, ('AL_fim_da_live_termina_quem_jogou=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- Saldo de partidas (migration 203, decisão do PPA em 30/11/2026): por partida, saldo que acumula e não
  -- expira, revezamento para todos, sem lotação, sair e tirar guardam o saldo, Battlepass sem a party.
  begin
    update public.store_products set party_mode = 'partidas' where id = prod;
    update public.store_bookings set queue_state = 'removido' where is_test and queue_state in ('aguardando', 'na_party');
    update public.store_live_sessions set status = 'encerrada' where is_test and status = 'ao_vivo';
    live4 := public.party_fila_abrir_live(true, 1, 1, null);
    insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
      buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
    values (prod, var, 'Vaga na party da live', 'Partida', 4500, 3, u3, 'Teste do saldo', 'teste.fila@formuladota.com.br', null, 'pix', true)
    returning id into o15;
    insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
      buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
    values (prod, var, 'Vaga na party da live', 'Partida', 1500, 1, u4, 'Teste do saldo', 'teste.fila@formuladota.com.br', null, 'pix', true)
    returning id into o16;
    insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
      buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
    values (prod, var, 'Vaga na party da live', 'Partida', 3000, 2, u3, 'Teste do saldo', 'teste.fila@formuladota.com.br', null, 'pix', true)
    returning id into o17;
  exception when others then
    r := array_append(r, ('saldo_preparo=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AM. Compra sem lotação: com a fila de tamanho 1, as compras de 3 e de 1 partida entram.
  begin
    e1 := public.store_reservar_fila(o15, prod, 3, null, true);
    e2 := public.store_reservar_fila(o16, prod, 1, null, true);
    r := array_append(r, (case when e1 is not null and e2 is not null then 'AM_saldo_sem_lotacao=ok'
      else 'AM_saldo_sem_lotacao=FALHOU(' || coalesce(e1::text, 'null') || ',' || coalesce(e2::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AM_saldo_sem_lotacao=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AN. Quem tem saldo reveza: depois da partida, cede o lugar a quem espera, guarda o resto do saldo, e
  --     quem esperava é chamado.
  begin
    perform public.party_fila_chamar(live4, e1);
    perform public.party_fila_partida_terminou(live4, 0);
    select queue_state, matches_played into st, n from public.store_bookings where id = e1;
    v := public.party_fila_chamar(live4, null);
    r := array_append(r, (case when st = 'aguardando' and n = 1 and v = e2 then 'AN_saldo_reveza=ok'
      else 'AN_saldo_reveza=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(n::text, 'null') || ',' || coalesce(v::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AN_saldo_reveza=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AO. Sem ninguém esperando, quem tem saldo fica na party para a próxima partida.
  begin
    perform public.party_fila_partida_terminou(live4, 1);
    v := public.party_fila_chamar(live4, null);
    perform public.party_fila_partida_terminou(live4, 2);
    select queue_state, matches_played into st, n from public.store_bookings where id = e1;
    select queue_state into st2 from public.store_bookings where id = e2;
    r := array_append(r, (case when v = e1 and st = 'na_party' and n = 2 and st2 = 'concluido' then 'AO_saldo_fica_sem_fila=ok'
      else 'AO_saldo_fica_sem_fila=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(n::text, 'null') || ',' || coalesce(st2, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AO_saldo_fica_sem_fila=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AP. Acabou o saldo de uma compra e a pessoa tem outra: continua na party pela outra.
  begin
    e3 := public.store_reservar_fila(o17, prod, 2, null, true);
    perform public.party_fila_partida_terminou(live4, 3);
    select queue_state into st from public.store_bookings where id = e1;
    select queue_state into st2 from public.store_bookings where id = e3;
    r := array_append(r, (case when st = 'concluido' and st2 = 'na_party' then 'AP_outra_compra_continua=ok'
      else 'AP_outra_compra_continua=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(st2, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AP_outra_compra_continua=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AQ. Fila eterna: tirar da party devolve para a fila com o saldo inteiro, e a pessoa fica nela.
  begin
    perform public.party_fila_tirar_da_party(e3);
    select queue_state, seats - matches_played into st, n from public.store_bookings where id = e3;
    r := array_append(r, (case when st = 'aguardando' and n = 2 then 'AQ_com_saldo_fica_na_fila=ok'
      else 'AQ_com_saldo_fica_na_fila=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(n::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AQ_com_saldo_fica_na_fila=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AR. Mais ou menos partidas numa compra vale para quem está na fila.
  begin
    n := public.party_fila_ajustar_partidas(e3, 1);
    select queue_state into st from public.store_bookings where id = e3;
    r := array_append(r, (case when st = 'aguardando' and n = 3 then 'AR_ajustar_na_fila=ok'
      else 'AR_ajustar_na_fila=FALHOU(' || coalesce(st, 'null') || ',' || coalesce(n::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AR_ajustar_na_fila=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AS. O Battlepass não dá mais a party: assinante de teste ativo, com Steam, e a entrada não nasce.
  begin
    insert into public.subscriptions (user_id, status, tier, provider, next_payment_date, is_test)
    values (u4, 'authorized', 'battlepass', 'mp', now() + interval '20 days', true);
    insert into public.steam_links (user_id, steam_id_64, persona)
    select u4, '76561202254389185', 'Teste do saldo'
     where not exists (select 1 from public.steam_links where user_id = u4);
    r := array_append(r, (case when public.battlepass_ativo(u4, true) and public.party_fila_entrar_battlepass(u4, true) is null
      then 'AS_battlepass_sem_party=ok' else 'AS_battlepass_sem_party=FALHOU(entrou ou sem assinante)' end)::text);
  exception when others then
    r := array_append(r, ('AS_battlepass_sem_party=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AT. O preço: R$ 15 a partida e, a partir de 10, R$ 12 cada.
  begin
    select p.volume_min, p.volume_price_cents, pv.price_cents into n, n1, n2
      from public.store_products p join public.store_product_variants pv on pv.product_id = p.id where p.id = prod limit 1;
    r := array_append(r, (case when n = 10 and n1 = 1200 and n2 = 1500 then 'AT_preco_por_partida=ok'
      else 'AT_preco_por_partida=FALHOU(' || coalesce(n::text, 'null') || ',' || coalesce(n1::text, 'null') || ',' || coalesce(n2::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('AT_preco_por_partida=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AU. Nenhuma vaga do dia paga e sem jogar ficou para trás (viraram 2 partidas na 203).
  begin
    select count(*) into n from public.store_bookings
     where not is_test and modo = 'dia' and source = 'pedido' and matches_played = 0
       and (queue_state in ('aguardando', 'na_party') or (queue_state is null and status = 'reservado'));
    r := array_append(r, (case when n = 0 then 'AU_vaga_do_dia_virou_partidas=ok' else 'AU_vaga_do_dia_virou_partidas=FALHOU(' || n || ')' end)::text);
    perform public.party_fila_encerrar_live(live4);
  exception when others then
    r := array_append(r, ('AU_vaga_do_dia_virou_partidas=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- MS. Mudar o saldo de uma vez (migration 204): sobe e desce para qualquer número de 0 a 99; a menos sai
  --     primeiro da compra que representa a pessoa (que fica com ao menos 1) e depois das outras, da mais
  --     nova para a mais antiga; zero tira da fila e da party; cada mudança fica no histórico.
  select s.user_id into us2 from public.steam_links s join public.profiles p on p.id = s.user_id
   where not coalesce(p.is_admin, false) and s.user_id <> us
     and not exists (select 1 from public.store_bookings b where b.user_id = s.user_id and b.is_test)
   order by s.user_id limit 1;

  -- MS1. Sobe o saldo na compra que representa a pessoa, e grava antes, depois e quem mudou.
  begin
    m1 := public.party_fila_adicionar_cortesia(us2, 2, true);
    n := public.party_fila_mudar_saldo(m1, 7, u);
    select seats into n1 from public.store_bookings where id = m1;
    select count(*) into nl from public.store_saldo_ajustes
     where booking_id = m1 and user_id = us2 and admin_id = u and saldo_antes = 2 and saldo_depois = 7 and is_test;
    r := array_append(r, (case when n = 7 and n1 = 7 and nl = 1 then 'MS1_sobe_o_saldo=ok'
      else 'MS1_sobe_o_saldo=FALHOU(' || coalesce(n::text, 'null') || ',' || coalesce(n1::text, 'null') || ',' || coalesce(nl::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('MS1_sobe_o_saldo=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- MS2. Desce; o mesmo número não grava de novo; fora de 0 a 99 não muda nada.
  begin
    n := public.party_fila_mudar_saldo(m1, 3, null);
    n1 := public.party_fila_mudar_saldo(m1, 3, null);
    n2 := public.party_fila_mudar_saldo(m1, 100, null);
    n0 := public.party_fila_mudar_saldo(m1, -1, null);
    select count(*) into nl from public.store_saldo_ajustes where booking_id = m1 and motivo = 'ajuste';
    r := array_append(r, (case when n = 3 and n1 = 3 and n2 is null and n0 is null and nl = 2
      and (select seats from public.store_bookings where id = m1) = 3
      then 'MS2_desce_e_confere_a_faixa=ok'
      else 'MS2_desce_e_confere_a_faixa=FALHOU(' || coalesce(n::text, 'null') || ',' || coalesce(n2::text, 'null') || ',' || coalesce(nl::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('MS2_desce_e_confere_a_faixa=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- MS3. Com duas compras, a menos sai primeiro da representante (fica 1) e o resto da mais nova; a mais
  --      volta toda para a representante.
  begin
    insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, quantity, user_id,
      buyer_name, buyer_email, buyer_whatsapp, payment_method, is_test)
    values (prod, var, 'Vaga na party da live', 'Partida', 6000, 4, us2, 'Teste do saldo', 'teste.fila@formuladota.com.br', null, 'pix', true)
    returning id into o18;
    m2 := public.store_reservar_fila(o18, prod, 4, null, true);
    n := public.party_fila_mudar_saldo(m1, 2, null);
    select seats into n1 from public.store_bookings where id = m1;
    select seats into n2 from public.store_bookings where id = m2;
    n0 := public.party_fila_mudar_saldo(m1, 9, null);
    r := array_append(r, (case when n = 2 and n1 = 1 and n2 = 1 and n0 = 9
      and (select seats from public.store_bookings where id = m1) = 8 and (select seats from public.store_bookings where id = m2) = 1
      and (select count(*) from public.store_bookings where id in (m1, m2) and queue_state = 'aguardando') = 2
      then 'MS3_duas_compras=ok'
      else 'MS3_duas_compras=FALHOU(' || coalesce(n::text, 'null') || ',' || coalesce(n1::text, 'null') || ',' || coalesce(n2::text, 'null') || ',' || coalesce(n0::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('MS3_duas_compras=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- MS4. Zero tira da party e da fila todas as compras da pessoa; depois disso, não há saldo para mudar.
  begin
    live5 := public.party_fila_abrir_live(true, 1, 1, null);
    v := public.party_fila_chamar(live5, m1);
    n := public.party_fila_mudar_saldo(m1, 0, null);
    n1 := public.party_fila_mudar_saldo(m1, 3, null);
    select count(*) into nl from public.store_saldo_ajustes where user_id = us2 and is_test and motivo = 'ajuste';
    r := array_append(r, (case when v = m1 and n = 0 and n1 is null and nl = 5
      and (select count(*) from public.store_bookings where id in (m1, m2) and queue_state = 'removido' and queue_exit = 'tirado' and finished_at is not null) = 2
      and not exists (select 1 from public.store_bookings where is_test and queue_state = 'na_party')
      then 'MS4_zero_tira_da_fila=ok'
      else 'MS4_zero_tira_da_fila=FALHOU(' || coalesce(v::text, 'null') || ',' || coalesce(n::text, 'null') || ',' || coalesce(nl::text, 'null') || ')' end)::text);
    perform public.party_fila_encerrar_live(live5);
  exception when others then
    r := array_append(r, ('MS4_zero_tira_da_fila=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- MS5. Depois do zero, uma cortesia nova entra na fila, e o saldo dela muda como o de qualquer compra.
  begin
    m3 := public.party_fila_adicionar_cortesia(us2, 2, true);
    n := public.party_fila_mudar_saldo(m3, 5, null);
    select queue_state, seats into st, n1 from public.store_bookings where id = m3;
    r := array_append(r, (case when n = 5 and st = 'aguardando' and n1 = 5 then 'MS5_cortesia_nova_muda=ok'
      else 'MS5_cortesia_nova_muda=FALHOU(' || coalesce(n::text, 'null') || ',' || coalesce(st, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('MS5_cortesia_nova_muda=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- EX1. A cortesia entra no histórico do saldo (migration 206), com quem deu e o saldo antes e depois;
  --      dar de novo soma na mesma compra e grava outra linha.
  begin
    select count(*) into n0 from public.store_saldo_ajustes where user_id = us2 and motivo = 'cortesia';
    v := public.party_fila_adicionar_cortesia(us2, 3, true, u);
    select count(*) into nl from public.store_saldo_ajustes
     where user_id = us2 and booking_id = v and motivo = 'cortesia' and admin_id = u and saldo_antes = 5 and saldo_depois = 8 and is_test;
    r := array_append(r, (case when v = m3 and nl = 1
      and (select count(*) from public.store_saldo_ajustes where user_id = us2 and motivo = 'cortesia') = n0 + 1
      then 'EX1_cortesia_no_historico=ok' else 'EX1_cortesia_no_historico=FALHOU(' || coalesce(nl::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('EX1_cortesia_no_historico=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- EX2. O histórico só aceita os dois motivos: ajuste do PPA e cortesia.
  begin
    insert into public.store_saldo_ajustes (user_id, booking_id, saldo_antes, saldo_depois, motivo, is_test) values (us2, m3, 0, 1, 'presente', true);
    r := array_append(r, 'EX2_motivo_fechado=FALHOU(gravou)'::text);
  exception when check_violation then
    r := array_append(r, 'EX2_motivo_fechado=ok'::text);
  when others then
    r := array_append(r, ('EX2_motivo_fechado=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- PF1 e PF2 (migration 210): o Pix que chegou fora da loja vira pedido pago (pix_fora, sem aviso de venda) e
  --   saldo na fila, como a compra do site; a função recusa quantidade, valor, origem e data sem sentido, e
  --   quem registra tem de ser admin.
  begin
    select id into adm from public.profiles where is_admin order by created_at limit 1;
    pf := public.party_fila_registrar_pix_fora(u2, 5250, 3, 'livepix', now() - interval '1 day', true, adm, 'teste do e2e');
    select count(*) into pfn from public.store_orders o join public.store_bookings b on b.order_id = o.id
     where o.id = pf and o.status = 'pago' and o.payment_method = 'pix_fora' and o.amount_cents = 5250
       and o.paid_amount_cents = 5250 and o.quantity = 3 and o.variant_label = '3 partidas' and o.user_id = u2
       and o.notified_at is not null and o.paid_at < now() - interval '23 hours' and o.is_test
       and o.details->>'origem' = 'livepix' and o.details->>'registrado_por' = adm::text
       and b.seats = 3 and b.matches_played = 0 and b.source = 'pedido' and b.queue_state = 'aguardando' and b.user_id = u2 and b.is_test;
    r := array_append(r, (case when pf is not null and pfn = 1 then 'PF1_pix_fora_vira_pedido_e_saldo=ok'
      else 'PF1_pix_fora_vira_pedido_e_saldo=FALHOU(' || coalesce(pf::text, 'null') || ',' || coalesce(pfn::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('PF1_pix_fora_vira_pedido_e_saldo=FALHOU(' || sqlerrm || ')')::text);
  end;
  begin
    r := array_append(r, (case when public.party_fila_registrar_pix_fora(u2, 5250, 0, 'livepix', now(), true, adm) is null
        and public.party_fila_registrar_pix_fora(u2, 5250, 201, 'livepix', now(), true, adm) is null
        and public.party_fila_registrar_pix_fora(u2, 0, 3, 'livepix', now(), true, adm) is null
        and public.party_fila_registrar_pix_fora(u2, 5250, 3, 'cartao', now(), true, adm) is null
        and public.party_fila_registrar_pix_fora(u2, 5250, 3, 'livepix', now() + interval '1 day', true, adm) is null
        and public.party_fila_registrar_pix_fora(u2, 5250, 3, 'livepix', now() - interval '90 days', true, adm) is null
        and public.party_fila_registrar_pix_fora(u2, 5250, 3, 'livepix', now(), true, u) is null
        and public.party_fila_registrar_pix_fora(u2, 5250, 3, 'livepix', now(), true, adm) is not null
      then 'PF2_recusa_o_que_nao_faz_sentido=ok' else 'PF2_recusa_o_que_nao_faz_sentido=FALHOU' end)::text);
  exception when others then
    r := array_append(r, ('PF2_recusa_o_que_nao_faz_sentido=FALHOU(' || sqlerrm || ')')::text);
  end;
  -- PF4 (migration 212): um Pix grande, de R$ 500, vira 41 partidas num registro só (o pedido guarda as 41).
  begin
    pf := public.party_fila_registrar_pix_fora(u2, 50000, 41, 'livepix', now() - interval '2 hours', true, adm);
    select count(*) into pfn from public.store_orders o join public.store_bookings b on b.order_id = o.id
     where o.id = pf and o.quantity = 41 and o.variant_label = '41 partidas' and b.seats = 41;
    r := array_append(r, (case when pf is not null and pfn = 1 then 'PF4_pix_grande_ate_200_partidas=ok'
      else 'PF4_pix_grande_ate_200_partidas=FALHOU(' || coalesce(pf::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('PF4_pix_grande_ate_200_partidas=FALHOU(' || sqlerrm || ')')::text);
  end;
  -- PF5 (migration 213): a doação convertida em saldo entra com a origem "doacao", que fica no pedido.
  begin
    pf := public.party_fila_registrar_pix_fora(u2, 50000, 41, 'doacao', now() - interval '3 hours', true, adm, 'doação no LivePix');
    select count(*) into pfn from public.store_orders o join public.store_bookings b on b.order_id = o.id
     where o.id = pf and o.details->>'origem' = 'doacao' and o.details->>'observacao' = 'doação no LivePix' and b.seats = 41;
    r := array_append(r, (case when pf is not null and pfn = 1 then 'PF5_doacao_convertida=ok'
      else 'PF5_doacao_convertida=FALHOU(' || coalesce(pf::text, 'null') || ')' end)::text);
  exception when others then
    r := array_append(r, ('PF5_doacao_convertida=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- O. Logado comum não opera a fila, não reserva direto e não lê as reservas.
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  -- PF3 (migration 210): logado comum não registra Pix fora da loja.
  begin
    perform public.party_fila_registrar_pix_fora(u, 5250, 3, 'livepix', now(), true, u);
    r := array_append(r, 'PF3_logado_nao_registra_pix=FALHOU(executou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'PF3_logado_nao_registra_pix=ok'::text);
  when others then
    r := array_append(r, ('PF3_logado_nao_registra_pix=FALHOU(' || sqlerrm || ')')::text);
  end;
  begin
    perform public.party_fila_chamar(live, null);
    r := array_append(r, 'O_logado_chama=FALHOU(executou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'O_logado_chama=ok'::text);
  end;
  begin
    perform public.store_reservar_fila(o3, prod, 1, hold, true);
    r := array_append(r, 'O_logado_reserva=FALHOU(executou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'O_logado_reserva=ok'::text);
  end;
  begin
    perform public.party_fila_adicionar_cortesia(u, 1, true);
    r := array_append(r, 'O_logado_cortesia=FALHOU(executou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'O_logado_cortesia=ok'::text);
  end;
  begin
    perform public.party_fila_tirar_da_party(b3);
    r := array_append(r, 'O_logado_tira_da_party=FALHOU(executou)'::text);
  exception when insufficient_privilege or undefined_function then
    r := array_append(r, (case when sqlstate = '42883' then 'O_logado_tira_da_party=FALHOU(sem funcao)' else 'O_logado_tira_da_party=ok' end)::text);
  end;
  begin
    perform public.party_fila_ajustar_partidas(b3, 5);
    r := array_append(r, 'O_logado_ajusta=FALHOU(executou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'O_logado_ajusta=ok'::text);
  end;
  begin
    select count(*) into n from public.store_bookings;
    r := array_append(r, (case when n = 0 then 'O_logado_le_reservas=ok' else 'O_logado_le_reservas=FALHOU(' || n || ')' end)::text);
  exception when insufficient_privilege then
    r := array_append(r, 'O_logado_le_reservas=ok'::text);
  end;
  begin
    perform public.party_fila_mudar_saldo(m3, 9, u);
    r := array_append(r, 'O_logado_muda_saldo=FALHOU(executou)'::text);
  exception when insufficient_privilege or undefined_function then
    r := array_append(r, (case when sqlstate = '42883' then 'O_logado_muda_saldo=FALHOU(sem funcao)' else 'O_logado_muda_saldo=ok' end)::text);
  end;
  begin
    select count(*) into n from public.store_saldo_ajustes;
    r := array_append(r, (case when n = 0 then 'O_logado_le_historico_do_saldo=ok' else 'O_logado_le_historico_do_saldo=FALHOU(' || n || ')' end)::text);
  exception when insufficient_privilege or undefined_table then
    r := array_append(r, (case when sqlstate = '42P01' then 'O_logado_le_historico_do_saldo=FALHOU(sem tabela)' else 'O_logado_le_historico_do_saldo=ok' end)::text);
  end;

  -- P. Visitante também não.
  set local role anon;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  begin
    perform public.party_fila_abrir_live(false, 8, 4, null);
    r := array_append(r, 'P_visitante_abre_live=FALHOU(executou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'P_visitante_abre_live=ok'::text);
  end;
  begin
    perform public.party_fila_mudar_saldo(m3, 9, null);
    r := array_append(r, 'P_visitante_muda_saldo=FALHOU(executou)'::text);
  exception when insufficient_privilege or undefined_function then
    r := array_append(r, (case when sqlstate = '42883' then 'P_visitante_muda_saldo=FALHOU(sem funcao)' else 'P_visitante_muda_saldo=ok' end)::text);
  end;

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
