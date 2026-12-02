-- Teste de regressão da loja de Shards (migration 224, spec docs/loja/shards.md): ninguém credita nem debita
-- Shards pela própria sessão, o pacote pago credita uma vez (e não dá XP), a troca debita e entrega na mesma
-- transação, a troca sem saldo falha sem entregar, e o arrependimento só devolve o pacote não usado e no prazo.
-- Termina SEMPRE num erro proposital (RESULTADO: ...), então a transação inteira volta e nada fica gravado.
-- PASSA quando todos os itens dizem "=ok"; cada "=FALHOU" é uma regressão. Sem a 224 os itens ficam FALHOU: para
-- testar antes de aplicar, junte o SQL dela antes deste arquivo, numa consulta só (o erro do fim desfaz os dois).
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/shards.sql 4 10
do $$
declare
  a uuid;
  b uuid;
  c uuid;
  prod uuid;
  v1000 uuid;
  v2750 uuid;
  v6000 uuid;
  cos_comum uuid;
  cos_imortal uuid;
  cos_gratis uuid;
  cos_plano uuid;
  cos_novato uuid;
  fila_teste uuid;
  o_pend uuid;
  o1 uuid;
  o2 uuid;
  o3 uuid;
  o4 uuid;
  o5 uuid;
  o6 uuid;
  res jsonb;
  txt text;
  bid uuid;
  n int;
  m int;
  x int;
  y int;
  xp0 int;
  r text[] := '{}';
begin
  -- Três contas sem XP, sem Shards, sem pedido e sem extrato: o teste dá a elas o que precisa pela porta única.
  select ul.user_id into a from public.user_levels ul join public.profiles p on p.id = ul.user_id
   where not coalesce(p.is_admin, false) and ul.total_xp_earned = 0 and ul.current_shards = 0 and ul.current_level = 1
     and not exists (select 1 from public.store_orders o where o.user_id = ul.user_id)
     and not exists (select 1 from public.progresso_extrato e where e.user_id = ul.user_id)
   order by ul.user_id limit 1;
  select ul.user_id into b from public.user_levels ul join public.profiles p on p.id = ul.user_id
   where not coalesce(p.is_admin, false) and ul.total_xp_earned = 0 and ul.current_shards = 0 and ul.current_level = 1
     and not exists (select 1 from public.store_orders o where o.user_id = ul.user_id)
     and not exists (select 1 from public.progresso_extrato e where e.user_id = ul.user_id)
     and ul.user_id <> a
   order by ul.user_id limit 1;
  select ul.user_id into c from public.user_levels ul join public.profiles p on p.id = ul.user_id
   where not coalesce(p.is_admin, false) and ul.total_xp_earned = 0 and ul.current_shards = 0 and ul.current_level = 1
     and not exists (select 1 from public.store_orders o where o.user_id = ul.user_id)
     and not exists (select 1 from public.progresso_extrato e where e.user_id = ul.user_id)
     and ul.user_id not in (a, b)
   order by ul.user_id limit 1;
  select id into cos_comum from public.cosmetics where slug = 'ring_tier_aprendiz';
  select id into cos_imortal from public.cosmetics where slug = 'ring_tier_mistico';
  select id into cos_gratis from public.cosmetics where slug = 'ring_classic';
  select id into cos_plano from public.cosmetics where slug = 'bg_dota_09';
  select id into cos_novato from public.cosmetics where slug = 'ring_tier_novato';
  select id into fila_teste from public.store_live_sessions where is_test and status = 'fila' limit 1;
  if a is null or b is null or c is null or cos_comum is null or cos_imortal is null or cos_gratis is null
     or cos_plano is null or cos_novato is null or fila_teste is null then
    raise exception 'RESULTADO: faltam contas, cosméticos ou a fila aberta de teste para testar';
  end if;

  -- Steam de a e de c (fictícia, acima de qualquer conta real): a troca por partida pede a Steam.
  delete from public.steam_links where user_id in (a, b, c);
  insert into public.steam_links (user_id, steam_id_64, persona) values
    (a, '76561202254990001', 'teste-shards-a'),
    (c, '76561202254990003', 'teste-shards-c');

  -- ---------- 224: catálogo, chave e funções fechadas ----------
  select p.id into prod from public.store_products p where p.slug = 'shards';
  begin
    select id into v1000 from public.store_product_variants where product_id = prod and slug = 'pacote-1000';
    select id into v2750 from public.store_product_variants where product_id = prod and slug = 'pacote-2750';
    select id into v6000 from public.store_product_variants where product_id = prod and slug = 'pacote-6000';
    execute 'select count(*) from public.store_product_variants v where v.product_id = $1 and v.active and
               ((v.slug = ''pacote-1000'' and v.price_cents = 1000 and v.shards = 1000)
             or (v.slug = ''pacote-2750'' and v.price_cents = 2500 and v.shards = 2750)
             or (v.slug = ''pacote-6000'' and v.price_cents = 5000 and v.shards = 6000))' into n using prod;
    select count(*) into m from public.store_products where id = prod and not active and requires_login;
    r := array_append(r, 'pacotes aprovados (1.000, 2.750 e 6.000), fora da /loja=' || case when n = 3 and m = 1 then 'ok' else 'FALHOU(' || n || ',' || m || ')' end);
  exception when others then
    r := array_append(r, 'pacotes aprovados=FALHOU(' || left(sqlerrm, 70) || ')');
  end;
  -- A venda nasceu desligada e o PPA a ligou em 02/12/2026: o teste confere só que a chave existe.
  select count(*) into n from public.feature_flags where key = 'loja_shards';
  r := array_append(r, 'chave loja_shards existe=' || case when n = 1 then 'ok' else 'FALHOU' end);
  begin
    select count(*) into n from (values
      ('public.shards_trocar_por_partida(uuid, boolean)'),
      ('public.shards_trocar_por_cosmetico(uuid, uuid)'),
      ('public.shards_devolver_pacote(uuid, uuid)'),
      ('public.shards_desfazer_devolucao(uuid, integer)'),
      ('public.shards_estornar_pacote(uuid, uuid, integer)'),
      ('public.shards_compras_do_usuario(uuid, boolean)'),
      ('public.shards_menor_saldo_desde(uuid, bigint)'),
      ('public.shards_preco_do_cosmetico(text, jsonb)'),
      ('public.shards_cumpre_merito(jsonb, integer)'),
      ('public.shards_devolucao_do_pacote(uuid)'),
      ('public.shards_numero(integer)'),
      ('public.progresso_do_pacote()'),
      ('public.conceder_progresso(uuid, integer, integer, text, text, text, timestamp with time zone)')
    ) as f(assinatura)
    where has_function_privilege('anon', f.assinatura, 'EXECUTE') or has_function_privilege('authenticated', f.assinatura, 'EXECUTE');
    r := array_append(r, 'funções dos Shards fechadas para visitante e logado=' || case when n = 0 then 'ok' else 'FALHOU(' || n || ')' end);
  exception when others then
    r := array_append(r, 'funções dos Shards fechadas para visitante e logado=FALHOU(' || left(sqlerrm, 60) || ')');
  end;
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname like 'shards\_trocar\_%';
  r := array_append(r, 'só existem a troca por partida e por cosmético (lugar na fila não se vende)=' || case when n = 2 then 'ok' else 'FALHOU(' || n || ')' end);

  -- ---------- compra: o pacote pago credita uma vez, sem XP ----------
  begin
    execute 'insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
               buyer_name, buyer_email, payment_method, status, is_test, shards)
             values ($1, $2, ''Shards'', ''1.000 Shards'', 1000, $3, ''Teste'', ''teste@shards.invalid'', ''pix'', ''pendente'', false, 1000)
             returning id' into o_pend using prod, v1000, a;
    select count(*) into n from public.progresso_extrato where user_id = a;
    r := array_append(r, 'pacote pendente não credita=' || case when n = 0 then 'ok' else 'FALHOU' end);
    execute 'insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
               buyer_name, buyer_email, payment_method, status, is_test, shards)
             values ($1, $2, ''Shards'', ''1.000 Shards'', 1000, $3, ''Teste'', ''teste@shards.invalid'', ''pix'', ''pendente'', false, 1000)
             returning id' into o1 using prod, v1000, a;
    update public.store_orders set status = 'pago', paid_at = now(), paid_amount_cents = 1000, mp_payment_id = 'teste-shards-' || o1 where id = o1;
    update public.store_orders set status = 'em_revisao' where id = o1;
    update public.store_orders set status = 'pago' where id = o1;
    select count(*), coalesce(sum(shards), 0) into n, m from public.progresso_extrato where origem = 'pacote' and chave = o1::text;
    select current_shards, total_xp_earned into x, y from public.user_levels where user_id = a;
    r := array_append(r, 'compra confirmada duas vezes credita uma vez=' || case when n = 1 and m = 1000 and x = 1000 then 'ok' else 'FALHOU(' || n || ',' || m || ',' || x || ')' end);
    select count(*) into n from public.progresso_extrato where chave = o1::text and xp <> 0;
    r := array_append(r, 'pacote de Shards não dá XP=' || case when n = 0 and y = 0 then 'ok' else 'FALHOU(' || n || ',' || y || ')' end);
  exception when others then
    r := array_append(r, 'compra credita uma vez=FALHOU(' || left(sqlerrm, 70) || ')');
  end;

  -- ---------- ninguém credita nem debita pela própria sessão ----------
  set local role service_role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.conceder_progresso(a, 0, 99999, 'marco', 'invasao-shards:' || a, 'x');
    r := array_append(r, 'logado não credita Shards=FALHOU');
  exception when insufficient_privilege then
    r := array_append(r, 'logado não credita Shards=ok');
  end;
  begin
    execute 'select public.shards_trocar_por_cosmetico($1, $2)' using a, cos_imortal;
    r := array_append(r, 'logado não troca pela própria sessão=FALHOU');
  exception when insufficient_privilege then
    r := array_append(r, 'logado não troca pela própria sessão=ok');
  when others then
    r := array_append(r, 'logado não troca pela própria sessão=FALHOU(' || left(sqlerrm, 60) || ')');
  end;
  begin
    execute 'select public.shards_devolver_pacote($1, $2)' using a, o1;
    r := array_append(r, 'logado não pede devolução direto no banco=FALHOU');
  exception when insufficient_privilege then
    r := array_append(r, 'logado não pede devolução direto no banco=ok');
  when others then
    r := array_append(r, 'logado não pede devolução direto no banco=FALHOU(' || left(sqlerrm, 60) || ')');
  end;
  begin
    update public.store_orders set status = 'pago' where id = o_pend;
    get diagnostics n = row_count;
    r := array_append(r, 'logado não marca o próprio pacote como pago=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'logado não marca o próprio pacote como pago=ok');
  end;
  begin
    insert into public.user_cosmetics (user_id, cosmetic_id, acquired_via) values (a, cos_imortal, 'shards');
    r := array_append(r, 'logado não se dá cosmético=FALHOU');
  exception when others then
    r := array_append(r, 'logado não se dá cosmético=ok');
  end;
  reset role;

  -- ---------- troca por partida: debita 1.500 e põe na fila, na mesma transação ----------
  begin
    perform public.conceder_progresso(a, 0, 2000, 'marco', 'teste-shards:a', 'Teste');
    execute 'select public.shards_trocar_por_partida($1, true)' into res using a;
    bid := (res->>'booking_id')::uuid;
    select count(*) into n from public.store_bookings
     where id = bid and user_id = a and source = 'shards' and order_id is null and seats = 1 and is_test
       and queue_state = 'aguardando' and status = 'confirmado';
    select count(*) into m from public.progresso_extrato where user_id = a and origem = 'troca' and shards = -1500 and chave = 'partida:' || bid;
    select current_shards into x from public.user_levels where user_id = a;
    r := array_append(r, 'troca por partida debita 1.500 e entra na fila=' || case when (res->>'ok')::boolean and n = 1 and m = 1 and x = 1500
      then 'ok' else 'FALHOU(' || coalesce(res::text, 'null') || ',' || n || ',' || m || ',' || x || ')' end);
  exception when others then
    r := array_append(r, 'troca por partida debita 1.500 e entra na fila=FALHOU(' || left(sqlerrm, 70) || ')');
  end;
  begin
    execute 'select public.shards_trocar_por_partida($1, true)' into res using b;
    select count(*) into n from public.store_bookings where user_id = b and source = 'shards';
    r := array_append(r, 'troca por partida sem Steam não entrega=' || case when not (res->>'ok')::boolean and res->>'motivo' = 'steam' and n = 0 then 'ok' else 'FALHOU(' || res::text || ')' end);
    insert into public.steam_links (user_id, steam_id_64, persona) values (b, '76561202254990002', 'teste-shards-b');
    execute 'select public.shards_trocar_por_partida($1, true)' into res using b;
    select count(*) into n from public.store_bookings where user_id = b and source = 'shards';
    select count(*) into m from public.progresso_extrato where user_id = b;
    r := array_append(r, 'troca por partida sem saldo falha sem entregar=' || case when not (res->>'ok')::boolean and res->>'motivo' = 'saldo' and n = 0 and m = 0
      then 'ok' else 'FALHOU(' || res::text || ',' || n || ',' || m || ')' end);
    execute 'select public.shards_trocar_por_cosmetico($1, $2)' into res using b, cos_imortal;
    select count(*) into n from public.user_cosmetics where user_id = b and cosmetic_id = cos_imortal;
    r := array_append(r, 'troca por cosmético sem saldo falha sem entregar=' || case when not (res->>'ok')::boolean and res->>'motivo' = 'saldo' and n = 0
      then 'ok' else 'FALHOU(' || res::text || ',' || n || ')' end);
  exception when others then
    r := array_append(r, 'troca sem saldo falha sem entregar=FALHOU(' || left(sqlerrm, 70) || ')');
  end;

  -- ---------- troca por cosmético: o preço da raridade, uma vez por item ----------
  begin
    execute 'select public.shards_trocar_por_cosmetico($1, $2)' into res using a, cos_comum;
    select count(*) into n from public.user_cosmetics where user_id = a and cosmetic_id = cos_comum and acquired_via = 'shards';
    select count(*) into m from public.progresso_extrato where user_id = a and origem = 'troca' and shards = -1000;
    select current_shards into x from public.user_levels where user_id = a;
    r := array_append(r, 'troca por cosmético comum debita 1.000 e entrega=' || case when (res->>'ok')::boolean and n = 1 and m = 1 and x = 500
      then 'ok' else 'FALHOU(' || coalesce(res::text, 'null') || ',' || n || ',' || m || ',' || x || ')' end);
    execute 'select public.shards_trocar_por_cosmetico($1, $2)' into res using a, cos_comum;
    select current_shards into x from public.user_levels where user_id = a;
    r := array_append(r, 'o mesmo cosmético não cobra duas vezes=' || case when not (res->>'ok')::boolean and res->>'motivo' = 'tem' and x = 500 then 'ok' else 'FALHOU(' || res::text || ')' end);
    execute 'select public.shards_trocar_por_cosmetico($1, $2)' into res using a, cos_gratis;
    n := case when not (res->>'ok')::boolean and res->>'motivo' = 'item' then 1 else 0 end;
    execute 'select public.shards_trocar_por_cosmetico($1, $2)' into res using a, cos_plano;
    n := n + case when not (res->>'ok')::boolean and res->>'motivo' = 'item' then 1 else 0 end;
    execute 'select public.shards_trocar_por_cosmetico($1, $2)' into res using a, cos_novato;
    n := n + case when not (res->>'ok')::boolean and res->>'motivo' = 'tem' then 1 else 0 end;
    select current_shards into x from public.user_levels where user_id = a;
    r := array_append(r, 'grátis, exclusivo de plano e o que o nível já dá não se trocam=' || case when n = 3 and x = 500 then 'ok' else 'FALHOU(' || n || ',' || x || ')' end);
    execute 'select array[public.shards_preco_do_cosmetico(''comum'', ''{"kind":"merito"}''), public.shards_preco_do_cosmetico(''raro'', ''{"kind":"merito"}''),
               public.shards_preco_do_cosmetico(''epico'', ''{"kind":"merito"}''), public.shards_preco_do_cosmetico(''lendario'', ''{"kind":"merito"}''),
               public.shards_preco_do_cosmetico(''imortal'', ''{"kind":"merito"}''), public.shards_preco_do_cosmetico(''raro'', ''{"kind":"free"}''),
               public.shards_preco_do_cosmetico(''imortal'', ''{"kind":"locked"}'')]::text' into txt;
    r := array_append(r, 'preço pela raridade (1.000 a 5.000), só no mérito=' || case when txt = '{1000,2000,3000,4000,5000,NULL,NULL}' then 'ok' else 'FALHOU(' || coalesce(txt, 'null') || ')' end);
  exception when others then
    r := array_append(r, 'troca por cosmético=FALHOU(' || left(sqlerrm, 70) || ')');
  end;

  -- ---------- porta única: débito só nas origens de troca e devolução, e nunca abaixo de zero ----------
  begin
    perform public.conceder_progresso(a, 0, -10, 'marco', 'teste-shards:debito-marco', 'Teste');
    r := array_append(r, 'débito por outra origem recusado=FALHOU');
  exception when others then
    r := array_append(r, 'débito por outra origem recusado=ok');
  end;
  begin
    perform public.conceder_progresso(a, 0, -999999, 'troca', 'teste-shards:debito-grande', 'Teste');
    r := array_append(r, 'saldo nunca fica negativo=FALHOU');
  exception when others then
    select current_shards into x from public.user_levels where user_id = a;
    r := array_append(r, 'saldo nunca fica negativo=' || case when sqlerrm like '%shards_insuficientes%' and x = 500 then 'ok' else 'FALHOU(' || left(sqlerrm, 60) || ')' end);
  end;

  -- ---------- arrependimento: no prazo e sem gastar ----------
  begin
    execute 'insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
               buyer_name, buyer_email, payment_method, status, is_test, shards, paid_at, paid_amount_cents, mp_payment_id)
             values ($1, $2, ''Shards'', ''1.000 Shards'', 1000, $3, ''Teste'', ''teste@shards.invalid'', ''cartao'', ''pago'', false, 1000, now(), 1000, ''teste-shards-o2'')
             returning id' into o2 using prod, v1000, a;
    -- a tinha 500 (ganhos e trocas antes): o pacote leva a 1.500 e o menor saldo desde ele é 1.500.
    execute 'select public.shards_devolver_pacote($1, $2)' into res using a, o2;
    select current_shards into x from public.user_levels where user_id = a;
    select count(*) into n from public.progresso_extrato where origem = 'pacote_devolvido' and chave = o2 || ':1' and shards = -1000;
    r := array_append(r, 'arrependimento no prazo e sem gastar segura os Shards=' || case when (res->>'ok')::boolean and (res->>'tentativa')::int = 1
      and res->>'mp_payment_id' = 'teste-shards-o2' and (res->>'valor_cents')::int = 1000 and x = 500 and n = 1
      then 'ok' else 'FALHOU(' || coalesce(res::text, 'null') || ',' || x || ',' || n || ')' end);
    execute 'select public.shards_devolver_pacote($1, $2)' into res using a, o2;
    select current_shards into x from public.user_levels where user_id = a;
    r := array_append(r, 'pedir de novo retoma a mesma devolução sem debitar=' || case when (res->>'ok')::boolean and (res->>'retomada')::boolean
      and (res->>'tentativa')::int = 1 and x = 500 then 'ok' else 'FALHOU(' || res::text || ',' || x || ')' end);
    update public.store_orders set status = 'reembolsado' where id = o2;
    select current_shards into x from public.user_levels where user_id = a;
    select count(*) into n from public.progresso_extrato where origem = 'pacote_devolvido' and chave like o2 || ':%';
    r := array_append(r, 'estorno confirmado não debita de novo=' || case when x = 500 and n = 1 then 'ok' else 'FALHOU(' || x || ',' || n || ')' end);
    execute 'select public.shards_devolver_pacote($1, $2)' into res using a, o2;
    r := array_append(r, 'pacote devolvido não volta de novo=' || case when not (res->>'ok')::boolean and res->>'motivo' = 'devolvido' then 'ok' else 'FALHOU(' || res::text || ')' end);
  exception when others then
    r := array_append(r, 'arrependimento no prazo=FALHOU(' || left(sqlerrm, 70) || ')');
  end;

  -- ---------- arrependimento fora do prazo, com Shards gastos e de pedido alheio ----------
  begin
    execute 'insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
               buyer_name, buyer_email, payment_method, status, is_test, shards, paid_at, paid_amount_cents, mp_payment_id)
             values ($1, $2, ''Shards'', ''2.750 Shards'', 2500, $3, ''Teste'', ''teste@shards.invalid'', ''pix'', ''pago'', false, 2750,
                     now() - interval ''7 days 1 minute'', 2500, ''teste-shards-o3'')
             returning id' into o3 using prod, v2750, b;
    select current_shards into y from public.user_levels where user_id = b;
    execute 'select public.shards_devolver_pacote($1, $2)' into res using b, o3;
    select current_shards into x from public.user_levels where user_id = b;
    r := array_append(r, 'arrependimento fora do prazo falha=' || case when not (res->>'ok')::boolean and res->>'motivo' = 'prazo' and y = 2750 and x = 2750
      then 'ok' else 'FALHOU(' || coalesce(res::text, 'null') || ',' || y || ',' || x || ')' end);

    execute 'insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
               buyer_name, buyer_email, payment_method, status, is_test, shards, paid_at, paid_amount_cents, mp_payment_id)
             values ($1, $2, ''Shards'', ''1.000 Shards'', 1000, $3, ''Teste'', ''teste@shards.invalid'', ''pix'', ''pago'', false, 1000, now(), 1000, ''teste-shards-o4'')
             returning id' into o4 using prod, v1000, c;
    execute 'select public.shards_trocar_por_cosmetico($1, $2)' into res using c, cos_comum;
    execute 'select public.shards_devolver_pacote($1, $2)' into res using c, o4;
    select current_shards into x from public.user_levels where user_id = c;
    r := array_append(r, 'arrependimento com os Shards já gastos falha=' || case when not (res->>'ok')::boolean and res->>'motivo' = 'gasto' and x = 0
      then 'ok' else 'FALHOU(' || coalesce(res::text, 'null') || ',' || x || ')' end);
    execute 'select public.shards_devolver_pacote($1, $2)' into res using b, o4;
    r := array_append(r, 'ninguém devolve o pacote de outra pessoa=' || case when not (res->>'ok')::boolean and res->>'motivo' = 'pedido' then 'ok' else 'FALHOU(' || res::text || ')' end);
  exception when others then
    r := array_append(r, 'arrependimento recusado=FALHOU(' || left(sqlerrm, 70) || ')');
  end;

  -- ---------- o estorno que o Mercado Pago recusa devolve os Shards, e dá para tentar de novo ----------
  begin
    execute 'insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
               buyer_name, buyer_email, payment_method, status, is_test, shards, paid_at, paid_amount_cents, mp_payment_id)
             values ($1, $2, ''Shards'', ''1.000 Shards'', 1000, $3, ''Teste'', ''teste@shards.invalid'', ''pix'', ''pago'', false, 1000, now(), 1000, ''teste-shards-o5'')
             returning id' into o5 using prod, v1000, b;
    execute 'select public.shards_devolver_pacote($1, $2)' into res using b, o5;
    execute 'select public.shards_desfazer_devolucao($1, 1)' using o5;
    select current_shards into x from public.user_levels where user_id = b;
    select count(*) into n from public.progresso_extrato where origem = 'pacote_restituido' and chave = o5 || ':1' and shards = 1000;
    execute 'select public.shards_devolver_pacote($1, $2)' into res using b, o5;
    select current_shards into y from public.user_levels where user_id = b;
    r := array_append(r, 'estorno recusado devolve os Shards e deixa tentar de novo=' || case when x = 3750 and n = 1 and (res->>'ok')::boolean
      and (res->>'tentativa')::int = 2 and y = 2750 then 'ok' else 'FALHOU(' || x || ',' || n || ',' || coalesce(res::text, 'null') || ',' || y || ')' end);
  exception when others then
    r := array_append(r, 'estorno recusado devolve os Shards=FALHOU(' || left(sqlerrm, 70) || ')');
  end;

  -- ---------- estorno fora do site: tira o que ainda está no saldo, nunca abaixo de zero ----------
  begin
    execute 'insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, user_id,
               buyer_name, buyer_email, payment_method, status, is_test, shards, paid_at, paid_amount_cents, mp_payment_id)
             values ($1, $2, ''Shards'', ''6.000 Shards'', 5000, $3, ''Teste'', ''teste@shards.invalid'', ''cartao'', ''pago'', false, 6000, now(), 5000, ''teste-shards-o6'')
             returning id' into o6 using prod, v6000, c;
    execute 'select public.shards_trocar_por_cosmetico($1, $2)' into res using c, cos_imortal;
    select current_shards into y from public.user_levels where user_id = c;
    update public.store_orders set status = 'reembolsado' where id = o6;
    select current_shards into x from public.user_levels where user_id = c;
    select count(*) into n from public.progresso_extrato where origem = 'pacote_devolvido' and chave = o6 || ':1' and shards = -1000;
    r := array_append(r, 'estorno fora do site tira o que está no saldo, sem ficar negativo=' || case when (res->>'ok')::boolean and y = 1000 and x = 0 and n = 1
      then 'ok' else 'FALHOU(' || coalesce(res::text, 'null') || ',' || y || ',' || x || ',' || n || ')' end);
  exception when others then
    r := array_append(r, 'estorno fora do site=FALHOU(' || left(sqlerrm, 70) || ')');
  end;

  -- ---------- o cosmético trocado se equipa sem o nível que ele pedia ----------
  set local role service_role;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.equip_cosmetic(cos_imortal);
    r := array_append(r, 'cosmético trocado se equipa sem o nível=ok');
  exception when others then
    r := array_append(r, 'cosmético trocado se equipa sem o nível=FALHOU(' || left(sqlerrm, 60) || ')');
  end;
  begin
    perform public.equip_cosmetic((select id from public.cosmetics where slug = 'frame_mystic'));
    r := array_append(r, 'cosmético de mérito que a conta não tem continua travado=FALHOU');
  exception when others then
    r := array_append(r, 'cosmético de mérito que a conta não tem continua travado=ok');
  end;
  reset role;

  -- ---------- no fim: o extrato ainda soma o saldo de toda conta ----------
  select count(*) into n
    from public.user_levels ul
    left join (select e.user_id, sum(e.xp) sx, sum(e.shards) ss from public.progresso_extrato e group by 1) e on e.user_id = ul.user_id
   where coalesce(e.sx, 0) <> ul.total_xp_earned or coalesce(e.ss, 0) <> ul.current_shards;
  select count(*) into m from public.user_levels where current_shards < 0 and user_id in (a, b, c);
  r := array_append(r, 'extrato soma o saldo no fim e ninguém fica negativo=' || case when n = 0 and m = 0 then 'ok' else 'FALHOU(' || n || ',' || m || ')' end);

  raise exception 'RESULTADO: %', array_to_string(r, ' | ');
end $$;
