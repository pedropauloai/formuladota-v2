-- Teste de regressão do pedido da análise na live (migrations 280 e 310): o dono só pede para a própria partida (ranked
-- importada ou lobby do site), quem não assina não pede, um pedido por janela de 30 dias (o anual tem 12), nenhum novo
-- com um na fila, a recusa devolve o direito, o pedido só abre no 8º dia de cada assinatura nova (a carência, que a
-- renovação não reabre), e ninguém cria, muda ou apaga pedido pelo navegador. Confere também que a
-- janela do banco é a mesma de src/lib/analise/live.test.ts (mensal, cartão, anual e a folga) e que o banco recusa dado
-- torto. Termina SEMPRE num erro proposital (RESULTADO: ...), então a transação inteira volta e nada fica gravado.
-- "pedido do dono aceito", "lobby do site aceito", "decisão do PPA" e "recusa devolve o direito" são os controles
-- positivos: sem a migration eles falham e o resultado sai vermelho. Sem a 310, a carência falha.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/analise-na-live.sql 4 10
do $$
declare
  dono uuid;
  outro uuid;
  novo uuid;
  renova uuid;
  admin uuid;
  liga_user uuid;
  liga_match bigint;
  sub_outro uuid;
  sub_novo uuid;
  sub_renova uuid;
  pedido uuid;
  pedido_outro uuid;
  pedido_liga uuid;
  rotulo text;
  res jsonb;
  txt text;
  n int;
  j record;
  r text[] := '{}';
  d0 constant timestamptz := '2026-12-01 15:00:00+00';
  dia constant interval := interval '24 hours';
begin
  select mp.user_id, md.dota_match_id::bigint into liga_user, liga_match
    from public.match_players mp join public.match_details md on md.match_id = mp.match_id
   where mp.user_id is not null and md.dota_match_id ~ '^[0-9]+$'
     and not exists (select 1 from public.subscriptions s where s.user_id = mp.user_id)
   order by md.dota_match_id limit 1;
  select p.id into dono from public.profiles p
   where not coalesce(p.is_admin, false) and p.id is distinct from liga_user
     and not exists (select 1 from public.subscriptions s where s.user_id = p.id)
     and not exists (select 1 from public.match_players mp where mp.user_id = p.id)
   order by p.id limit 1;
  select p.id into outro from public.profiles p
   where not coalesce(p.is_admin, false) and p.id is distinct from liga_user and p.id <> dono
     and not exists (select 1 from public.subscriptions s where s.user_id = p.id)
     and not exists (select 1 from public.match_players mp where mp.user_id = p.id)
   order by p.id limit 1;
  select p.id into novo from public.profiles p
   where not coalesce(p.is_admin, false) and p.id is distinct from liga_user and p.id not in (dono, outro)
     and not exists (select 1 from public.subscriptions s where s.user_id = p.id)
     and not exists (select 1 from public.match_players mp where mp.user_id = p.id)
   order by p.id limit 1;
  select p.id into renova from public.profiles p
   where not coalesce(p.is_admin, false) and p.id is distinct from liga_user and p.id not in (dono, outro, novo)
     and not exists (select 1 from public.subscriptions s where s.user_id = p.id)
     and not exists (select 1 from public.match_players mp where mp.user_id = p.id)
   order by p.id limit 1;
  select id into admin from public.profiles where is_admin order by id limit 1;
  if dono is null or outro is null or novo is null or renova is null or admin is null or liga_user is null then
    raise exception 'RESULTADO: faltam jogadores, admin ou partida do lobby para o teste';
  end if;

  begin
    select count(*) into n from pg_class where oid = to_regclass('public.analise_live_pedidos') and relrowsecurity;
    r := array_append(r, 'RLS ligada=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'RLS ligada=FALHOU');
  end;

  -- A janela do banco é a mesma do teste puro (src/lib/analise/live.test.ts).
  begin
    select * into j from public.analise_live_janela_de(d0, d0 + 30 * dia, d0 + 15 * dia);
    n := case when j.inicio = d0 and j.fim = d0 + 30 * dia and j.indice = 1 and j.total = 1 then 1 else 0 end;
    select * into j from public.analise_live_janela_de(d0, d0 + 31 * dia, d0 + 30.5 * dia);
    n := n + case when j.inicio = d0 and j.fim = d0 + 31 * dia and j.indice = 1 and j.total = 1 then 1 else 0 end;
    select * into j from public.analise_live_janela_de(d0, d0 + 45 * dia, d0 + 40 * dia);
    n := n + case when j.indice = 1 and j.total = 1 then 1 else 0 end;
    r := array_append(r, 'janela do mensal (30, 31 e 45 dias)=' || case when n = 3 then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'janela do mensal (30, 31 e 45 dias)=FALHOU');
  end;
  begin
    select * into j from public.analise_live_janela_de(d0, d0 + 365 * dia, d0);
    n := case when j.inicio = d0 and j.fim = d0 + 30 * dia and j.indice = 1 and j.total = 12 then 1 else 0 end;
    select * into j from public.analise_live_janela_de(d0, d0 + 365 * dia, d0 + 30 * dia);
    n := n + case when j.inicio = d0 + 30 * dia and j.fim = d0 + 60 * dia and j.indice = 2 then 1 else 0 end;
    select * into j from public.analise_live_janela_de(d0, d0 + 365 * dia, d0 + 95 * dia);
    n := n + case when j.inicio = d0 + 90 * dia and j.fim = d0 + 120 * dia and j.indice = 4 then 1 else 0 end;
    select * into j from public.analise_live_janela_de(d0, d0 + 365 * dia, d0 + 329.9 * dia);
    n := n + case when j.indice = 11 then 1 else 0 end;
    select * into j from public.analise_live_janela_de(d0, d0 + 365 * dia, d0 + 330 * dia);
    n := n + case when j.inicio = d0 + 330 * dia and j.fim = d0 + 365 * dia and j.indice = 12 then 1 else 0 end;
    r := array_append(r, 'janela do anual (12, a última com o resto)=' || case when n = 5 then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'janela do anual (12, a última com o resto)=FALHOU');
  end;
  begin
    select * into j from public.analise_live_janela_de(d0, d0 + 30 * dia, d0 + 32 * dia);
    n := case when j.inicio = d0 and j.indice = 1 then 1 else 0 end;
    select * into j from public.analise_live_janela_de(d0, d0 + 365 * dia, d0 + 366 * dia);
    n := n + case when j.indice = 12 then 1 else 0 end;
    r := array_append(r, 'na folga do cartão vale a última janela=' || case when n = 2 then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'na folga do cartão vale a última janela=FALHOU');
  end;

  -- As partidas e os Battlepass de teste (tudo volta no fim).
  begin
    insert into public.ranked_partidas (dota_match_id, start_time, duration_s) values (1, now(), 2400), (2, now(), 2400), (3, now(), 2400);
    insert into public.minhas_partidas (user_id, dota_match_id, account_id, player_slot, hero_id, vitoria, inicio, duracao_s)
    values (dono, 1, 11, 0, 74, true, now(), 2400), (dono, 2, 11, 0, 1, false, now(), 2400), (outro, 3, 12, 128, 8, true, now(), 2400);
    insert into public.subscriptions (user_id, status, tier, provider, is_test, started_at, next_payment_date)
    values (dono, 'authorized', 'battlepass', 'pix', true, now() - 5 * dia, now() + 25 * dia);
  exception when others then r := array_append(r, 'preparo=FALHOU');
  end;

  -- Sem pagamento, a janela é a da própria assinatura.
  begin
    select * into j from public.analise_live_janela(dono, true);
    r := array_append(r, 'janela da assinatura sem pagamento=' ||
      case when j.total = 1 and j.fim > now() + 24 * dia and j.inicio < now() - 4 * dia then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'janela da assinatura sem pagamento=FALHOU');
  end;

  -- O servidor pede pelo dono: aceito, com a linha numa linha só, o herói e o resultado da partida e a medalha.
  set local role service_role;
  begin
    res := public.analise_live_pedir(dono, 1, E'  olha a minha\n rota  até os 10 ', 80::smallint, true);
    pedido := (res->>'id')::uuid;
    select count(*) into n from public.analise_live_pedidos
     where id = pedido and user_id = dono and fonte = 'ranked' and status = 'na_fila' and heroi_id = 74 and vitoria
       and rank_tier = 80 and nota = 'olha a minha rota até os 10' and periodo_fim > now() and is_test;
    r := array_append(r, 'pedido do dono aceito=' || case when res->>'resultado' = 'ok' and n = 1 then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'pedido do dono aceito=FALHOU');
  end;
  begin
    res := public.analise_live_pedir(dono, 3, null, null, true);
    r := array_append(r, 'partida de outra pessoa recusada=' || case when res->>'resultado' = 'partida_alheia' then 'ok' else 'FALHOU' end);
    res := public.analise_live_pedir(dono, liga_match, null, null, true);
    r := array_append(r, 'lobby de outra pessoa recusado=' || case when res->>'resultado' = 'partida_alheia' then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'partida de outra pessoa recusada=FALHOU');
  end;
  begin
    res := public.analise_live_pedir(dono, 2, null, null, true);
    r := array_append(r, 'segundo pedido com um na fila recusado=' || case when res->>'resultado' = 'pedido_aberto' then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'segundo pedido com um na fila recusado=FALHOU');
  end;
  begin
    res := public.analise_live_pedir(dono, 2, repeat('a', 141), null, true);
    r := array_append(r, 'linha comprida recusada=' || case when res->>'resultado' = 'invalido' then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'linha comprida recusada=FALHOU');
  end;

  -- O PPA marca analisada com o link do VOD: a janela fica usada; o link pode trocar depois; não vira recusada.
  begin
    txt := public.analise_live_decidir(pedido, 'analisada', 'https://www.youtube.com/watch?v=abc&t=3600s', null, admin);
    select count(*) into n from public.analise_live_pedidos
     where id = pedido and status = 'analisada' and decidido_em is not null and decidido_por = admin and vod_url like 'https://www.youtube.com/%';
    r := array_append(r, 'decisão do PPA (analisada com o VOD)=' || case when txt = 'ok' and n = 1 then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'decisão do PPA (analisada com o VOD)=FALHOU');
  end;
  begin
    res := public.analise_live_pedir(dono, 2, null, null, true);
    r := array_append(r, 'um por período=' || case when res->>'resultado' = 'periodo_usado' and (res->>'janela_fim')::timestamptz > now() then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'um por período=FALHOU');
  end;
  begin
    txt := public.analise_live_decidir(pedido, 'analisada', 'https://youtu.be/xyz?t=60', null, admin);
    select count(*) into n from public.analise_live_pedidos where id = pedido and vod_url = 'https://youtu.be/xyz?t=60';
    r := array_append(r, 'o link do VOD troca depois=' || case when txt = 'ok' and n = 1 then 'ok' else 'FALHOU' end);
    txt := public.analise_live_decidir(pedido, 'recusada', null, 'mudei de ideia', admin);
    r := array_append(r, 'analisada não vira recusada=' || case when txt = 'estado' then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'o link do VOD troca depois=FALHOU');
  end;

  -- Quem não assina não pede, nem para a própria partida.
  begin
    res := public.analise_live_pedir(outro, 3, null, null, true);
    r := array_append(r, 'quem não assina não pede=' || case when res->>'resultado' = 'sem_battlepass' then 'ok' else 'FALHOU' end);
    res := public.analise_live_pedir(dono, 1, null, null, false);
    r := array_append(r, 'Battlepass de teste não vale fora do teste=' || case when res->>'resultado' = 'sem_battlepass' then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'quem não assina não pede=FALHOU');
  end;
  reset role;

  -- O anual: o período do pagamento tem 12 janelas, e a recusa devolve o direito da janela.
  begin
    insert into public.subscriptions (user_id, status, tier, provider, is_test, started_at, next_payment_date)
    values (outro, 'authorized', 'battlepass', 'pix', true, now() - 65 * dia, now() + 300 * dia)
    returning id into sub_outro;
    insert into public.subscription_payments (subscription_id, user_id, method, status, amount_cents, paid_amount_cents, period_start, period_end, paid_at, is_test)
    values (sub_outro, outro, 'pix', 'pago', 49900, 49900, now() - 65 * dia, now() + 300 * dia, now() - 65 * dia, true);
    select * into j from public.analise_live_janela(outro, true);
    r := array_append(r, 'janela do pagamento anual (a 3a de 12)=' ||
      case when j.total = 12 and j.indice = 3 and abs(extract(epoch from (j.inicio - (now() - 5 * dia)))) < 1 then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'janela do pagamento anual (a 3a de 12)=FALHOU');
  end;
  set local role service_role;
  begin
    res := public.analise_live_pedir(outro, 3, null, null, true);
    pedido_outro := (res->>'id')::uuid;
    txt := public.analise_live_decidir(pedido_outro, 'recusada', null, '   ', admin);
    r := array_append(r, 'recusa sem motivo recusada=' || case when txt = 'invalido' then 'ok' else 'FALHOU' end);
    txt := public.analise_live_decidir(pedido_outro, 'recusada', null, E'partida  sem\nreplay', admin);
    select count(*) into n from public.analise_live_pedidos where id = pedido_outro and status = 'recusada' and motivo = 'partida sem replay';
    r := array_append(r, 'recusa com o motivo numa linha=' || case when txt = 'ok' and n = 1 then 'ok' else 'FALHOU' end);
    res := public.analise_live_pedir(outro, 3, 'de novo', null, true);
    r := array_append(r, 'recusa devolve o direito=' || case when res->>'resultado' = 'ok' then 'ok' else 'FALHOU' end);
    txt := public.analise_live_decidir(pedido_outro, 'analisada', null, null, admin);
    r := array_append(r, 'recusada não vira analisada=' || case when txt = 'estado' then 'ok' else 'FALHOU' end);
    txt := public.analise_live_decidir((res->>'id')::uuid, 'analisada', 'http://youtube.com/x', null, admin);
    r := array_append(r, 'VOD sem https recusado=' || case when txt = 'invalido' then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'recusa devolve o direito=FALHOU');
  end;
  reset role;

  -- O lobby do site: quem jogou pede (o herói e o resultado vêm de match_players).
  begin
    insert into public.subscriptions (user_id, status, tier, provider, is_test, started_at, next_payment_date)
    values (liga_user, 'authorized', 'battlepass', 'pix', true, now() - dia, now() + 29 * dia);
    set local role service_role;
    res := public.analise_live_pedir(liga_user, liga_match, null, null, true);
    pedido_liga := (res->>'id')::uuid;
    select count(*) into n from public.analise_live_pedidos p
      join public.match_details md on md.dota_match_id = p.dota_match_id::text
      join public.match_players mp on mp.match_id = md.match_id and mp.user_id = p.user_id
     where p.id = pedido_liga and p.fonte = 'liga' and p.heroi_id = mp.hero_id and p.vitoria is not distinct from mp.is_winner;
    r := array_append(r, 'lobby do site aceito=' || case when res->>'resultado' = 'ok' and n = 1 then 'ok' else 'FALHOU' end);
    reset role;
  exception when others then
    reset role;
    r := array_append(r, 'lobby do site aceito=FALHOU');
  end;

  -- A carência da assinatura nova (migration 310): o pedido abre no 8º dia, e antes o banco recusa com a data. A volta
  -- depois de vencer é assinatura nova (novo: um mês de 100 dias atrás e o Pix de 2 dias atrás).
  begin
    insert into public.subscriptions (user_id, status, tier, provider, is_test, started_at, next_payment_date)
    values (novo, 'authorized', 'battlepass', 'pix', true, now() - 2 * dia, now() + 28 * dia)
    returning id into sub_novo;
    insert into public.subscription_payments (subscription_id, user_id, method, status, amount_cents, paid_amount_cents, period_start, period_end, paid_at, is_test)
    values (sub_novo, novo, 'pix', 'pago', 8990, 8990, now() - 100 * dia, now() - 70 * dia, now() - 100 * dia, true),
           (sub_novo, novo, 'pix', 'pago', 8990, 8990, now() - 2 * dia, now() + 28 * dia, now() - 2 * dia, true);
    insert into public.ranked_partidas (dota_match_id, start_time, duration_s) values (4, now(), 2400), (5, now(), 2400);
    insert into public.minhas_partidas (user_id, dota_match_id, account_id, player_slot, hero_id, vitoria, inicio, duracao_s)
    values (novo, 4, 13, 0, 2, true, now(), 2400), (renova, 5, 14, 0, 3, false, now(), 2400);
    set local role service_role;
    res := public.analise_live_pedir(novo, 4, null, null, true);
    reset role;
    select count(*) into n from public.analise_live_pedidos where user_id = novo;
    r := array_append(r, 'carência da volta depois de vencer recusada com a data=' ||
      case when res->>'resultado' = 'carencia' and (res->>'libera_em')::timestamptz = now() - 2 * dia + interval '7 days' and n = 0
      then 'ok' else 'FALHOU(' || coalesce(res->>'resultado', 'null') || ')' end);
    -- Seis dias depois (o pagamento da volta passa a ter 8 dias), o pedido abre.
    update public.subscription_payments
       set paid_at = paid_at - 6 * dia, period_start = period_start - 6 * dia, period_end = period_end - 6 * dia
     where user_id = novo and is_test and paid_at > now() - 3 * dia;
    set local role service_role;
    res := public.analise_live_pedir(novo, 4, null, null, true);
    reset role;
    r := array_append(r, 'no 8º dia da assinatura nova o pedido abre=' ||
      case when res->>'resultado' = 'ok' then 'ok' else 'FALHOU(' || coalesce(res->>'resultado', 'null') || ')' end);
  exception when others then
    reset role;
    r := array_append(r, 'carência da assinatura nova=FALHOU(' || sqlerrm || ')');
  end;
  -- O Pix pago com o Battlepass valendo (renova: pago há 6 dias, um dia antes do fim do mês anterior) não reabre a
  -- carência.
  begin
    insert into public.subscriptions (user_id, status, tier, provider, is_test, started_at, next_payment_date)
    values (renova, 'authorized', 'battlepass', 'pix', true, now() - 35 * dia, now() + 25 * dia)
    returning id into sub_renova;
    insert into public.subscription_payments (subscription_id, user_id, method, status, amount_cents, paid_amount_cents, period_start, period_end, paid_at, is_test)
    values (sub_renova, renova, 'pix', 'pago', 8990, 8990, now() - 35 * dia, now() - 5 * dia, now() - 35 * dia, true),
           (sub_renova, renova, 'pix', 'pago', 8990, 8990, now() - 5 * dia, now() + 25 * dia, now() - 6 * dia, true);
    set local role service_role;
    res := public.analise_live_pedir(renova, 5, null, null, true);
    reset role;
    r := array_append(r, 'a renovação não reabre a carência=' ||
      case when res->>'resultado' = 'ok' then 'ok' else 'FALHOU(' || coalesce(res->>'resultado', 'null') || ')' end);
  exception when others then
    reset role;
    r := array_append(r, 'a renovação não reabre a carência=FALHOU(' || sqlerrm || ')');
  end;

  -- Os índices seguram mesmo fora da função (o servidor gravando direto).
  begin
    insert into public.analise_live_pedidos (user_id, dota_match_id, fonte, periodo_inicio, periodo_fim, is_test)
    values (outro, 3, 'ranked', now() - 400 * dia, now() - 370 * dia, true);
    r := array_append(r, 'banco segura o segundo na fila=FALHOU');
  exception when unique_violation then r := array_append(r, 'banco segura o segundo na fila=ok');
    when others then r := array_append(r, 'banco segura o segundo na fila=FALHOU');
  end;
  begin
    insert into public.analise_live_pedidos (user_id, dota_match_id, fonte, status, decidido_em, periodo_inicio, periodo_fim, is_test)
    select dono, 2, 'ranked', 'analisada', now(), periodo_inicio, periodo_fim, true from public.analise_live_pedidos where id = pedido;
    r := array_append(r, 'banco segura dois no mesmo período=FALHOU');
  exception when unique_violation then r := array_append(r, 'banco segura dois no mesmo período=ok');
    when others then r := array_append(r, 'banco segura dois no mesmo período=FALHOU');
  end;

  -- O banco recusa dado torto.
  foreach rotulo in array array['status desconhecido', 'linha com quebra', 'VOD javascript', 'recusada sem motivo', 'janela invertida'] loop
    begin
      insert into public.analise_live_pedidos (user_id, dota_match_id, fonte, status, nota, vod_url, motivo, decidido_em, periodo_inicio, periodo_fim, is_test)
      values (dono, 9, 'ranked',
              case rotulo when 'status desconhecido' then 'feita' when 'VOD javascript' then 'analisada' when 'recusada sem motivo' then 'recusada' else 'na_fila' end,
              case when rotulo = 'linha com quebra' then E'a\nb' end,
              case when rotulo = 'VOD javascript' then 'javascript:alert(1)' end,
              null,
              case when rotulo in ('VOD javascript', 'recusada sem motivo') then now() end,
              now() - 900 * dia,
              case when rotulo = 'janela invertida' then now() - 901 * dia else now() - 870 * dia end,
              false);
      r := array_append(r, rotulo || ' recusado=FALHOU');
    exception when check_violation then r := array_append(r, rotulo || ' recusado=ok');
      when others then r := array_append(r, rotulo || ' recusado=FALHOU');
    end;
  end loop;

  -- O navegador (visitante, dono e outro): cada um lê só os seus; ninguém cria, muda, apaga nem chama as funções.
  foreach rotulo in array array['visitante', 'dono', 'outro'] loop
    if rotulo = 'visitante' then
      set local role anon;
    else
      set local role authenticated;
      perform set_config('request.jwt.claims',
        json_build_object('sub', case when rotulo = 'dono' then dono else outro end, 'role', 'authenticated')::text, true);
    end if;
    begin
      select count(*) into n from public.analise_live_pedidos;
      r := array_append(r, rotulo || ' lê só os seus=' ||
        case when n = (case rotulo when 'dono' then 1 when 'outro' then 2 else 0 end) then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' lê só os seus=' || case when rotulo = 'visitante' then 'ok' else 'FALHOU' end);
    end;
    begin
      insert into public.analise_live_pedidos (user_id, dota_match_id, fonte, periodo_inicio, periodo_fim, is_test)
      values (coalesce((select auth.uid()), dono), 2, 'ranked', now() + 400 * dia, now() + 430 * dia, true);
      r := array_append(r, rotulo || ' não cria pedido=FALHOU');
    exception when others then r := array_append(r, rotulo || ' não cria pedido=ok');
    end;
    begin
      update public.analise_live_pedidos set status = 'recusada', motivo = 'x', decidido_em = now(), vod_url = null;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não muda estado=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then r := array_append(r, rotulo || ' não muda estado=ok');
    end;
    begin
      delete from public.analise_live_pedidos;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não apaga=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then r := array_append(r, rotulo || ' não apaga=ok');
    end;
    begin
      perform public.analise_live_pedir(coalesce((select auth.uid()), dono), 2, null, null, true);
      r := array_append(r, rotulo || ' não chama o pedido=FALHOU');
    exception when others then r := array_append(r, rotulo || ' não chama o pedido=ok');
    end;
    begin
      perform public.analise_live_decidir(pedido, 'recusada', null, 'pelo navegador', null);
      r := array_append(r, rotulo || ' não chama a decisão=FALHOU');
    exception when others then r := array_append(r, rotulo || ' não chama a decisão=ok');
    end;
    begin
      perform public.analise_live_janela(dono, true);
      r := array_append(r, rotulo || ' não lê a janela de ninguém=FALHOU');
    exception when others then r := array_append(r, rotulo || ' não lê a janela de ninguém=ok');
    end;
    reset role;
  end loop;

  begin
    select count(*) into n from public.analise_live_pedidos where id = pedido and status = 'analisada' and vod_url = 'https://youtu.be/xyz?t=60';
    r := array_append(r, 'nada mudou por fora=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then r := array_append(r, 'nada mudou por fora=FALHOU');
  end;

  raise exception 'RESULTADO: %', array_to_string(r, ' | ');
end;
$$;
