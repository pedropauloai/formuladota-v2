-- Teste da conduta da liga (migrations 240 a 243, spec em docs/conduta/spec.md): a denúncia (só quem jogou, na
-- janela, uma por par, anônima para o denunciado), a gravação do cron e do admin (conferência do histórico, decisão
-- validada contra a escada, abandono de propósito e AFK que já começam na baixa prioridade), a fila (suspenso fora, inclusive pelo grupo, banimento seguindo a Steam, baixa
-- prioridade só com baixa prioridade), a divisão dos times igual à do TypeScript, o aviso dos 6 de 10 e o que cada
-- papel pode chamar. Usa jogadores de verdade e termina SEMPRE num erro proposital (RESULTADO: ...): nada fica
-- gravado. PASSA quando todos os itens dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Antes de aplicar as migrations, junte o SQL delas antes deste arquivo, numa consulta só: o erro do fim desfaz tudo.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/conduta.sql 4 10
do $$
declare
  u uuid[];
  adm uuid;
  sala uuid;
  sala2 uuid;
  sala_velha uuid;
  sala_viva uuid;
  sala_sem_fila uuid;
  grupo uuid;
  dota text := '9' || lpad(floor(random() * 1e9)::bigint::text, 9, '0');
  forcas int[] := array[5000, 4500, 500, 5000, 4500, 500, 4500, 500, 500, 500];
  todas jsonb := '["safelane","midlane","offlane","support","support_dedicated"]'::jsonb;
  s text;
  n int;
  b boolean;
  j jsonb;
  ext uuid;
  ext2 uuid;
  prop jsonb;
  r text[] := '{}';
  ok text;
begin
  select array_agg(x.id order by x.id) into u
  from (
    select p.id
    from public.profiles p
    join public.steam_links sl on sl.user_id = p.id
    where not coalesce(p.is_admin, false)
      and not exists (select 1 from public.party_members pm where pm.user_id = p.id)
      and not exists (select 1 from public.parties pa where pa.leader_id = p.id)
      and not exists (select 1 from public.match_queue q where q.user_id = p.id and q.status = 'waiting')
    order by p.id
    limit 14
  ) x;
  select p.id into adm from public.profiles p where p.is_admin order by p.id limit 1;
  if coalesce(array_length(u, 1), 0) < 14 or adm is null then raise exception 'RESULTADO: sem jogadores de teste'; end if;
  update public.profiles set is_tester = false, region = 'BR' where id = any(u);
  update public.user_stats_extended set career = coalesce(career, '{}'::jsonb) - 'rankTier' where user_id = any(u);

  -- Partida da liga encerrada agora: u1 a u5 nos Iluminados, u6 a u10 nos Temidos; u11 é de fora.
  insert into public.lobbies (name, password, game_mode, status, created_by, dota_match_id, ended_at)
  values ('teste conduta', 'x', 'all_pick', 'completed', u[1], dota, now()) returning id into sala;
  insert into public.match_proposals (status, assignments, expires_at, lobby_id) values ('confirmed', '[]'::jsonb, now(), sala);
  insert into public.lobby_players (lobby_id, user_id, team, slot)
  select sala, u[i], case when i <= 5 then 'radiant' else 'dire' end, ((i - 1) % 5)::smallint from generate_series(1, 10) i;
  -- Partida da liga de 4 dias atrás, partida ainda em jogo e partida sem fila (sala manual).
  insert into public.lobbies (name, password, game_mode, status, created_by, ended_at)
  values ('teste conduta velha', 'x', 'all_pick', 'completed', u[1], now() - interval '73 hours') returning id into sala_velha;
  insert into public.lobbies (name, password, game_mode, status, created_by)
  values ('teste conduta viva', 'x', 'all_pick', 'in_progress', u[1]) returning id into sala_viva;
  insert into public.lobbies (name, password, game_mode, status, created_by, ended_at)
  values ('teste conduta manual', 'x', 'all_pick', 'completed', u[1], now()) returning id into sala_sem_fila;
  insert into public.match_proposals (status, assignments, expires_at, lobby_id)
  values ('confirmed', '[]'::jsonb, now(), sala_velha), ('confirmed', '[]'::jsonb, now(), sala_viva);
  insert into public.lobby_players (lobby_id, user_id, team, slot)
  select l, u[i], case when i = 1 then 'radiant' else 'dire' end, 0::smallint
  from unnest(array[sala_velha, sala_viva, sala_sem_fila]) l, generate_series(1, 2) i;

  -- A. Denúncia, como o jogador (u1).
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u[1], 'role', 'authenticated')::text, true);
  s := public.conduta_denunciar(sala, u[6], 'comunicacao_toxica', 'xingou o time');
  r := r || ('A1_denuncia=' || case when s = 'ok' then 'ok' else 'FALHOU(' || s || ')' end);
  s := public.conduta_denunciar(sala, u[6], 'afk', '');
  r := r || ('A2_uma_por_par=' || case when s = 'ja_denunciou' then 'ok' else 'FALHOU(' || s || ')' end);
  s := public.conduta_denunciar(sala, u[1], 'afk', '');
  r := r || ('A3_a_si_mesmo=' || case when s = 'denunciado_invalido' then 'ok' else 'FALHOU(' || s || ')' end);
  s := public.conduta_denunciar(sala, u[11], 'afk', '');
  r := r || ('A4_quem_nao_jogou=' || case when s = 'denunciado_invalido' then 'ok' else 'FALHOU(' || s || ')' end);
  s := public.conduta_denunciar(sala, u[7], 'xingou', '');
  r := r || ('A5_motivo_invalido=' || case when s = 'motivo_invalido' then 'ok' else 'FALHOU(' || s || ')' end);
  s := public.conduta_denunciar(sala, u[7], 'afk', repeat('a', 501));
  r := r || ('A6_texto_longo=' || case when s = 'texto_longo' then 'ok' else 'FALHOU(' || s || ')' end);
  s := public.conduta_denunciar(sala_velha, u[2], 'afk', '');
  r := r || ('A7_fora_do_prazo=' || case when s = 'fora_do_prazo' then 'ok' else 'FALHOU(' || s || ')' end);
  s := public.conduta_denunciar(sala_viva, u[2], 'afk', '');
  r := r || ('A8_partida_em_jogo=' || case when s = 'partida_invalida' then 'ok' else 'FALHOU(' || s || ')' end);
  s := public.conduta_denunciar(sala_sem_fila, u[2], 'afk', '');
  r := r || ('A9_sala_manual=' || case when s = 'partida_invalida' then 'ok' else 'FALHOU(' || s || ')' end);
  begin
    insert into public.conduta_denuncias (lobby_id, denunciante_id, denunciado_id, motivo) values (sala, u[1], u[8], 'afk');
    r := r || 'A10_grava_direto=FALHOU(gravou)'::text;
  exception when insufficient_privilege then
    r := r || 'A10_grava_direto=ok'::text;
  end;
  select count(*) into n from public.conduta_denuncias where lobby_id = sala;
  r := r || ('A11_le_a_propria=' || case when n = 1 then 'ok' else 'FALHOU(' || n || ')' end);
  j := public.conduta_contexto_denuncia(dota);
  r := r || ('A12_contexto=' || case
    when (j->>'lobby_id')::uuid = sala and jsonb_array_length(j->'minhas') = 1 and jsonb_array_length(j->'participantes') = 10 then 'ok'
    else 'FALHOU(' || coalesce(j::text, 'nulo') || ')' end);
  begin
    perform public.conduta_registrar_partida(sala, null, dota, false, '[]'::jsonb, '[]'::jsonb, '{}'::uuid[], '{}'::jsonb);
    r := r || 'A13_registra_partida=FALHOU(chamou)'::text;
  exception when insufficient_privilege then
    r := r || 'A13_registra_partida=ok'::text;
  end;
  begin
    perform public.liga_melhor_divisao('[]'::jsonb);
    r := r || 'A14_divisao_pela_api=FALHOU(chamou)'::text;
  exception when insufficient_privilege then
    r := r || 'A14_divisao_pela_api=ok'::text;
  end;
  begin
    perform public._conduta_bloqueado(u[2]);
    r := r || 'A15_situacao_de_outro=FALHOU(chamou)'::text;
  exception when insufficient_privilege then
    r := r || 'A15_situacao_de_outro=ok'::text;
  end;

  -- O denunciado (u6) não vê a denúncia; quem não jogou (u11) não denuncia nem vê o contexto.
  perform set_config('request.jwt.claims', json_build_object('sub', u[6], 'role', 'authenticated')::text, true);
  select count(*) into n from public.conduta_denuncias where lobby_id = sala;
  r := r || ('A17_denunciado_nao_ve=' || case when n = 0 then 'ok' else 'FALHOU(' || n || ')' end);
  perform set_config('request.jwt.claims', json_build_object('sub', u[11], 'role', 'authenticated')::text, true);
  s := public.conduta_denunciar(sala, u[2], 'afk', '');
  r := r || ('A18_de_fora_nao_denuncia=' || case when s = 'nao_jogou' then 'ok' else 'FALHOU(' || s || ')' end);
  j := public.conduta_contexto_denuncia(dota);
  r := r || ('A19_de_fora_sem_contexto=' || case when j is null then 'ok' else 'FALHOU(' || j::text || ')' end);
  -- Uma denúncia de u2 contra u8, para o admin descartar no fim.
  perform set_config('request.jwt.claims', json_build_object('sub', u[2], 'role', 'authenticated')::text, true);
  s := public.conduta_denunciar(sala, u[8], 'atrapalhar', '');
  r := r || ('A20_outra_denuncia=' || case when s = 'ok' then 'ok' else 'FALHOU(' || s || ')' end);

  -- Visitante.
  set local role anon;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  begin
    perform public.conduta_denunciar(sala, u[2], 'afk', '');
    r := r || 'A21_visitante_denuncia=FALHOU(chamou)'::text;
  exception when insufficient_privilege then
    r := r || 'A21_visitante_denuncia=ok'::text;
  end;
  begin
    perform 1 from public.conduta_extrato limit 1;
    r := r || 'A22_visitante_le_extrato=FALHOU(leu)'::text;
  exception when insufficient_privilege then
    r := r || 'A22_visitante_le_extrato=ok'::text;
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);

  -- B. O cron registra a partida (chave de serviço): evidências, punição automática e a partida uma vez só. Os degraus
  -- iniciais ficam nos do padrão durante o teste (o erro do fim desfaz), seja qual for a configuração do momento.
  update public.conduta_config set degrau_inicial_abandono_clicado = 2, degrau_inicial_afk = 2, degrau_inicial_abandono_queda = 1 where id = 1;
  s := public.conduta_registrar_partida(sala, null, dota, false,
    jsonb_build_array(
      jsonb_build_object('user_id', u[7], 'tipo', 'saida_valve', 'motivo', 'abandono', 'automatica', true, 'detalhe', jsonb_build_object('saida', 3)),
      jsonb_build_object('user_id', u[6], 'tipo', 'chat', 'motivo', 'comunicacao_toxica', 'automatica', false, 'detalhe', jsonb_build_object('mensagens', '[]'::jsonb))
    ),
    jsonb_build_array(jsonb_build_object('user_id', u[7], 'tipo', 'saida_valve', 'detalhe', jsonb_build_object('saida', 3),
      'decisao', jsonb_build_object('motivo', 'abandono', 'punicao', 'baixa_prioridade', 'degrau', 2, 'tolerancia', false, 'partidas', 3, 'dias', null, 'ate', now() + interval '7 days', 'contagem', 0))),
    '{}'::uuid[], '{}'::jsonb);
  r := r || ('B1_registra=' || case when s = 'ok' then 'ok' else 'FALHOU(' || s || ')' end);
  s := public.conduta_registrar_partida(sala, null, dota, false, '[]'::jsonb, '[]'::jsonb, '{}'::uuid[], '{}'::jsonb);
  select count(*) into n from public.conduta_extrato where lobby_id = sala;
  r := r || ('B2_uma_vez_so=' || case when s = 'ja_avaliada' and n = 1 then 'ok' else 'FALHOU(' || s || ', ' || n || ')' end);
  select count(*) into n from public.conduta_evidencias v
  where v.lobby_id = sala and ((v.user_id = u[7] and v.status = 'aplicada' and v.extrato_id is not null) or (v.user_id = u[6] and v.status = 'pendente'));
  r := r || ('B3_evidencias=' || case when n = 2 then 'ok' else 'FALHOU(' || n || ')' end);
  select count(*) into n from public.conduta_extrato e
  where e.user_id = u[7] and e.origem = 'automatica' and e.degrau = 2 and e.punicao = 'baixa_prioridade' and e.partidas = 3
    and e.steam_id_64 = (select sl.steam_id_64 from public.steam_links sl where sl.user_id = u[7]);
  r := r || ('B4_extrato_com_steam=' || case when n = 1 then 'ok' else 'FALHOU(' || n || ')' end);
  begin
    perform public._conduta_gravar_punicao(u[7], sala, dota,
      jsonb_build_object('motivo', 'afk', 'punicao', 'aviso', 'degrau', 1, 'tolerancia', false, 'contagem', 0), 'admin', 'admin', '{}'::jsonb, adm, null);
    r := r || 'B5_historico_mudou=FALHOU(gravou)'::text;
  exception when others then
    r := r || ('B5_historico_mudou=' || case when sqlerrm like 'conduta_conflito%' then 'ok' else 'FALHOU(' || sqlerrm || ')' end);
  end;
  begin
    perform public._conduta_gravar_punicao(u[8], sala, dota,
      jsonb_build_object('motivo', 'afk', 'punicao', 'aviso', 'degrau', 2, 'tolerancia', false, 'contagem', 0), 'admin', 'admin', '{}'::jsonb, adm, null);
    r := r || 'B6_degrau_errado=FALHOU(gravou)'::text;
  exception when others then
    r := r || ('B6_degrau_errado=' || case when sqlerrm like 'conduta_decisao_invalida%' then 'ok' else 'FALHOU(' || sqlerrm || ')' end);
  end;
  begin
    perform public._conduta_gravar_punicao(u[8], sala, dota,
      jsonb_build_object('motivo', 'abandono', 'punicao', 'suspensao', 'degrau', null, 'tolerancia', true, 'contagem', 0), 'automatica', 'saida_valve', '{}'::jsonb, null, null);
    r := r || 'B7_tolerancia_que_pune=FALHOU(gravou)'::text;
  exception when others then
    r := r || ('B7_tolerancia_que_pune=' || case when sqlerrm like 'conduta_decisao_invalida%' then 'ok' else 'FALHOU(' || sqlerrm || ')' end);
  end;
  -- O punido (u7) lê o próprio extrato e nada além: nem a evidência, nem o extrato de outro.
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u[7], 'role', 'authenticated')::text, true);
  select (select count(*) from public.conduta_evidencias) * 100 + (select count(*) from public.conduta_extrato) * 10
       + (select count(*) from public.conduta_extrato e where e.user_id <> u[7])
    into n;
  r := r || ('B8_le_so_o_proprio=' || case when n = 10 then 'ok' else 'FALHOU(' || n || ')' end);
  reset role;
  perform set_config('request.jwt.claims', '', true);

  -- O degrau inicial (migration 243): abandono de propósito e AFK começam na baixa prioridade; a queda, no aviso.
  n := public._conduta_baixa_prioridade(u[7]);
  r := r || ('B9_abandono_de_proposito_ja_na_baixa=' || case when n = 3 then 'ok' else 'FALHOU(' || n || ')' end);
  select string_agg(c.column_name || '=' || c.column_default, ',' order by c.column_name) into ok
  from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = 'conduta_config' and c.column_name like 'degrau_inicial_%';
  r := r || ('B10_padrao_2_2_1=' || case
    when ok = 'degrau_inicial_abandono_clicado=2,degrau_inicial_abandono_queda=1,degrau_inicial_afk=2' then 'ok' else 'FALHOU(' || coalesce(ok, 'sem colunas') || ')' end);
  begin
    perform public._conduta_gravar_punicao(u[9], sala, dota,
      jsonb_build_object('motivo', 'afk', 'punicao', 'aviso', 'degrau', 1, 'tolerancia', false, 'contagem', 0), 'automatica', 'saida_valve', jsonb_build_object('saida', 4), null, null);
    r := r || 'B11_afk_no_aviso=FALHOU(gravou)'::text;
  exception when others then
    r := r || ('B11_afk_no_aviso=' || case when sqlerrm like 'conduta_decisao_invalida%' then 'ok' else 'FALHOU(' || sqlerrm || ')' end);
  end;
  begin
    perform public._conduta_gravar_punicao(u[9], sala, dota,
      jsonb_build_object('motivo', 'abandono', 'punicao', 'aviso', 'degrau', 1, 'tolerancia', false, 'contagem', 0), 'automatica', 'saida_valve', jsonb_build_object('saida', 3), null, null);
    r := r || 'B12_clique_no_aviso=FALHOU(gravou)'::text;
  exception when others then
    r := r || ('B12_clique_no_aviso=' || case when sqlerrm like 'conduta_decisao_invalida%' then 'ok' else 'FALHOU(' || sqlerrm || ')' end);
  end;
  begin
    ext := public._conduta_gravar_punicao(u[9], sala, dota,
      jsonb_build_object('motivo', 'abandono', 'punicao', 'aviso', 'degrau', 1, 'tolerancia', false, 'contagem', 0), 'automatica', 'saida_valve', jsonb_build_object('saida', 2), null, null);
    r := r || ('B13_queda_repetida_no_aviso=' || case when ext is not null then 'ok' else 'FALHOU(nulo)' end);
  exception when others then
    r := r || ('B13_queda_repetida_no_aviso=FALHOU(' || sqlerrm || ')');
  end;
  update public.conduta_config set degrau_inicial_afk = 3 where id = 1;
  begin
    perform public._conduta_gravar_punicao(u[10], sala, dota,
      jsonb_build_object('motivo', 'afk', 'punicao', 'baixa_prioridade', 'degrau', 2, 'tolerancia', false, 'partidas', 3, 'ate', now() + interval '7 days', 'contagem', 0),
      'automatica', 'saida_valve', jsonb_build_object('saida', 4), null, null);
    r := r || 'B14_inicial_da_configuracao=FALHOU(gravou)'::text;
  exception when others then
    r := r || ('B14_inicial_da_configuracao=' || case when sqlerrm like 'conduta_decisao_invalida%' then 'ok' else 'FALHOU(' || sqlerrm || ')' end);
  end;
  -- Degrau inicial além da escada: o último degrau é o teto (u12 não volta a jogar neste teste).
  update public.conduta_config set degrau_inicial_afk = 9 where id = 1;
  begin
    ext := public._conduta_gravar_punicao(u[12], sala, dota,
      jsonb_build_object('motivo', 'afk', 'punicao', 'banimento', 'degrau', 4, 'tolerancia', false, 'contagem', 0), 'automatica', 'saida_valve', jsonb_build_object('saida', 4), null, null);
    r := r || ('B15_teto_no_ultimo_degrau=' || case when ext is not null then 'ok' else 'FALHOU(nulo)' end);
  exception when others then
    r := r || ('B15_teto_no_ultimo_degrau=FALHOU(' || sqlerrm || ')');
  end;
  update public.conduta_config set degrau_inicial_afk = 2 where id = 1;
  begin
    update public.conduta_config set degrau_inicial_abandono_clicado = 0 where id = 1;
    r := r || 'B16_inicial_fora_da_faixa=FALHOU(gravou 0)'::text;
  exception when check_violation then
    begin
      update public.conduta_config set degrau_inicial_afk = 11 where id = 1;
      r := r || 'B16_inicial_fora_da_faixa=FALHOU(gravou 11)'::text;
    exception when check_violation then
      r := r || 'B16_inicial_fora_da_faixa=ok'::text;
    end;
  end;
  -- u7 sai da baixa prioridade para a formação do D usar os 10 de sempre.
  perform public.conduta_revogar((select e.id from public.conduta_extrato e where e.user_id = u[7] and e.lobby_id = sala), adm, 'teste');

  -- C. Suspensão tira da fila e barra a entrada, sozinho e pelo grupo; banimento segue a Steam; revogar libera.
  insert into public.match_queue (user_id, roles, game_mode, game_modes, status) values (u[11], todas, 'all_pick', array['all_pick'], 'waiting');
  ext := public._conduta_gravar_punicao(u[11], sala, dota,
    jsonb_build_object('motivo', 'atrapalhar', 'punicao', 'suspensao', 'degrau', 3, 'tolerancia', false, 'dias', 7, 'ate', now() + interval '7 days', 'contagem', 0),
    'admin', 'admin', '{}'::jsonb, adm, 'teste');
  select count(*) into n from public.match_queue where user_id = u[11] and status = 'waiting';
  r := r || ('C1_sai_da_fila=' || case when n = 0 then 'ok' else 'FALHOU(' || n || ')' end);
  b := public._conduta_bloqueado(u[11]);
  r := r || ('C2_bloqueado=' || case when b then 'ok' else 'FALHOU' end);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u[11], 'role', 'authenticated')::text, true);
  begin
    insert into public.match_queue (user_id, roles, game_mode, game_modes, status) values (u[11], todas, 'all_pick', array['all_pick'], 'waiting');
    r := r || 'C3_suspenso_entra=FALHOU(entrou)'::text;
  exception when insufficient_privilege then
    r := r || 'C3_suspenso_entra=ok'::text;
  end;
  b := public.conduta_eu_bloqueado();
  r := r || ('C4_eu_bloqueado=' || case when b then 'ok' else 'FALHOU' end);
  reset role;
  perform set_config('request.jwt.claims', '', true);
  insert into public.parties (leader_id) values (u[12]) returning id into grupo;
  insert into public.party_members (party_id, user_id) values (grupo, u[12]), (grupo, u[11]);
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u[12], 'role', 'authenticated')::text, true);
  j := public.enter_party_queue(array['all_pick']);
  r := r || ('C5_grupo_com_suspenso=' || case when j->>'error' = 'conduta' then 'ok' else 'FALHOU(' || j::text || ')' end);
  reset role;
  perform set_config('request.jwt.claims', '', true);
  insert into public.conduta_extrato (user_id, steam_id_64, motivo, punicao, degrau, origem, fonte)
  values (null, (select sl.steam_id_64 from public.steam_links sl where sl.user_id = u[13]), 'abandono', 'banimento', 4, 'admin', 'admin')
  returning id into ext2;
  b := public._conduta_bloqueado(u[13]);
  r := r || ('C6_banimento_pela_steam=' || case when b then 'ok' else 'FALHOU' end);
  b := public.conduta_revogar(ext2, adm, 'teste');
  r := r || ('C7_revoga=' || case when b and not public._conduta_bloqueado(u[13]) then 'ok' else 'FALHOU' end);
  begin
    perform public.conduta_revogar(ext, u[1], 'teste');
    r := r || 'C8_revoga_sem_admin=FALHOU(revogou)'::text;
  exception when others then
    r := r || ('C8_revoga_sem_admin=' || case when sqlerrm like 'conduta_sem_admin%' then 'ok' else 'FALHOU(' || sqlerrm || ')' end);
  end;

  -- D. Formação: u14 em baixa prioridade entra primeiro e fica de fora; os 10 normais formam com a divisão do
  -- divisao.test.ts ("separa": máscara 55, diferença 4.000). E o aviso dos 6 de 10 nasce uma vez só (E).
  perform public._conduta_gravar_punicao(u[14], sala, dota,
    jsonb_build_object('motivo', 'afk', 'punicao', 'baixa_prioridade', 'degrau', 2, 'tolerancia', false, 'partidas', 3, 'ate', now() + interval '7 days', 'contagem', 0),
    'automatica', 'saida_valve', '{}'::jsonb, null, null);
  insert into public.match_queue (user_id, roles, game_mode, game_modes, status, queue_mmr, joined_at)
  values (u[14], todas, 'all_pick', array['all_pick'], 'waiting', 3000, now() - interval '10 minutes');
  -- Uma entrada por comando, como na vida real: o gatilho do aviso conta a fila a cada uma.
  for n in 1..10 loop
    insert into public.match_queue (user_id, roles, game_mode, game_modes, status, queue_mmr, joined_at)
    values (u[n], todas, 'all_pick', array['all_pick'], 'waiting', forcas[n], now() - interval '5 minutes' + n * interval '1 second');
  end loop;
  perform public.try_form_match(10);
  select mp.assignments into prop
  from public.match_proposals mp
  where mp.id = (select q.proposal_id from public.match_queue q where q.user_id = u[1] and q.status = 'waiting');
  r := r || ('D1_formou_sem_a_baixa=' || case
    when jsonb_array_length(prop) = 10 and not exists (select 1 from jsonb_array_elements(prop) e where (e->>'user_id')::uuid = u[14]) then 'ok'
    else 'FALHOU(' || coalesce(prop::text, 'sem proposta') || ')' end);
  select string_agg(x.k, ',' order by x.k collate "C") into ok
  from (
    select (array_position(u, (e->>'user_id')::uuid))::text || ':' || (e->>'team') || ':' || (e->>'role') as k
    from jsonb_array_elements(prop) e
  ) x;
  r := r || ('D2_mesma_divisao_do_typescript=' || case
    when ok = '10:dire:support_dedicated,1:radiant:safelane,2:radiant:midlane,3:radiant:offlane,4:dire:safelane,5:radiant:support,6:radiant:support_dedicated,7:dire:midlane,8:dire:offlane,9:dire:support'
      then 'ok' else 'FALHOU(' || coalesce(ok, 'nada') || ')' end);
  select count(*) into n from public.liga_avisos_fila a where a.regiao = 'BR' and not a.is_test and a.criado_em >= now() and a.jogadores = 6;
  r := r || ('E1_aviso_dos_6=' || case when n = 1 then 'ok' else 'FALHOU(' || n || ')' end);
  select count(*) into n from public.liga_avisos_fila a where a.regiao = 'BR' and a.criado_em >= now();
  r := r || ('E2_aviso_uma_vez=' || case when n = 1 then 'ok' else 'FALHOU(' || n || ')' end);
  -- Dois de baixa prioridade (u13 entra agora) formam entre si; o suspenso que esperava (u11) fica de fora.
  perform public._conduta_gravar_punicao(u[13], sala, dota,
    jsonb_build_object('motivo', 'abandono', 'punicao', 'baixa_prioridade', 'degrau', 2, 'tolerancia', false, 'partidas', 3, 'ate', now() + interval '7 days', 'contagem', 0),
    'automatica', 'saida_valve', '{}'::jsonb, null, null);
  -- Se o C3 falhou, o suspenso já está na fila: tira antes, para o resto do teste seguir e acusar o resto.
  delete from public.match_queue where user_id = u[11] and status = 'waiting';
  insert into public.match_queue (user_id, roles, game_mode, game_modes, status, queue_mmr)
  values (u[13], todas, 'all_pick', array['all_pick'], 'waiting', 3000), (u[11], todas, 'all_pick', array['all_pick'], 'waiting', 3000);
  perform public.try_form_match(2);
  select mp.assignments into prop
  from public.match_proposals mp
  where mp.id = (select q.proposal_id from public.match_queue q where q.user_id = u[14] and q.status = 'waiting');
  r := r || ('D3_baixa_com_baixa=' || case
    when jsonb_array_length(prop) = 2 and exists (select 1 from jsonb_array_elements(prop) e where (e->>'user_id')::uuid = u[13]) then 'ok'
    else 'FALHOU(' || coalesce(prop::text, 'sem proposta') || ')' end);
  select count(*) into n from public.match_queue q where q.user_id = u[11] and q.status = 'waiting' and q.proposal_id is not null;
  r := r || ('D4_suspenso_fora_da_partida=' || case when n = 0 then 'ok' else 'FALHOU(' || n || ')' end);

  -- F. A divisão no banco é a do TypeScript (cenários do divisao.test.ts) e a força é a da medalha.
  select jsonb_agg(jsonb_build_object('entry_id', 'e' || (t.i - 1), 'user_id', 'u' || (t.i - 1),
      'roles', case when t.i in (3, 4) then '["midlane"]'::jsonb else '["safelane","offlane","support","support_dedicated"]'::jsonb end,
      'forca', t.f, 'unidade', 'e' || (t.i - 1)) order by t.i)
    into j
  from unnest(array[5000, 4000, 1000, 1000, 3000, 3000, 2000, 2000, 500, 500]) with ordinality t(f, i);
  j := public.liga_melhor_divisao(j);
  r := r || ('F1_funcoes=' || case when (j->>'mascara')::int = 341 and (j->>'diferenca')::int = 1000 then 'ok' else 'FALHOU(' || coalesce(j::text, 'nulo') || ')' end);
  select jsonb_agg(jsonb_build_object('entry_id', 'e' || (t.i - 1), 'user_id', 'u' || (t.i - 1), 'roles', todas, 'forca', t.f,
      'unidade', case when t.i <= 2 then 'duo' else 'e' || (t.i - 1) end) order by t.i)
    into j
  from unnest(array[5620, 5620, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000]) with ordinality t(f, i);
  j := public.liga_melhor_divisao(j);
  r := r || ('F2_party_inteira=' || case when (j->>'mascara')::int = 31 and not (j->>'mais_fortes_separados')::boolean then 'ok' else 'FALHOU(' || coalesce(j::text, 'nulo') || ')' end);
  select jsonb_agg(jsonb_build_object('entry_id', 'e' || (t.i - 1), 'user_id', 'u' || (t.i - 1),
      'roles', case when t.i <= 3 then '["midlane"]'::jsonb else todas end, 'forca', t.f, 'unidade', 'e' || (t.i - 1)) order by t.i)
    into j
  from unnest(array[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) with ordinality t(f, i);
  r := r || ('F3_sem_funcoes_nao_forma=' || case when public.liga_melhor_divisao(j) is null then 'ok' else 'FALHOU' end);
  r := r || ('F4_forca_da_medalha=' || case
    when public.liga_forca_medalha(80) = 5620 and public.liga_forca_medalha(75) = 5520 and public.liga_forca_medalha(53) = 3465
      and public.liga_forca_medalha(11) = 77 and public.liga_forca_medalha(null) is null and public.liga_forca_medalha(0) is null then 'ok'
    else 'FALHOU' end);

  -- G. Partida completa conta para a baixa prioridade aplicada antes dela, uma vez só.
  update public.conduta_extrato set criado_em = now() - interval '1 hour' where user_id = u[14] and punicao = 'baixa_prioridade';
  insert into public.lobbies (name, password, game_mode, status, created_by, ended_at)
  values ('teste conduta 2', 'x', 'all_pick', 'completed', u[1], now()) returning id into sala2;
  s := public.conduta_registrar_partida(sala2, null, null, false, '[]'::jsonb, '[]'::jsonb, array[u[14], u[13]], '{}'::jsonb);
  perform public.conduta_registrar_partida(sala2, null, null, false, '[]'::jsonb, '[]'::jsonb, array[u[14], u[13]], '{}'::jsonb);
  select coalesce(sum(e.cumpridas) filter (where e.user_id = u[14]), -1) * 10 + coalesce(sum(e.cumpridas) filter (where e.user_id = u[13]), -1)
    into n
  from public.conduta_extrato e where e.punicao = 'baixa_prioridade' and e.user_id in (u[13], u[14]);
  -- u14 (antes da partida): 1; u13 (aplicada junto com a partida): 0.
  r := r || ('G1_partida_cumprida=' || case when s = 'ok' and n = 10 then 'ok' else 'FALHOU(' || s || ', ' || n || ')' end);

  -- H. O admin aplica (a denúncia e a evidência pendentes de u6 viram aplicadas) e descarta (a de u8).
  ext := public.conduta_aplicar_admin(sala, u[6],
    jsonb_build_object('motivo', 'comunicacao_toxica', 'punicao', 'aviso', 'degrau', 1, 'tolerancia', false, 'contagem', 0), adm, 'xingou o time no chat');
  select count(*) into n from public.conduta_extrato e
  where e.id = ext and e.origem = 'admin' and e.decidido_por = adm and (e.detalhe->>'denuncias')::int = 1 and e.detalhe->'evidencias' = '["chat"]'::jsonb;
  r := r || ('H1_aplica=' || case when n = 1 then 'ok' else 'FALHOU(' || n || ')' end);
  select count(*) into n from public.conduta_denuncias d where d.lobby_id = sala and d.denunciado_id = u[6] and d.status = 'aplicada' and d.extrato_id = ext;
  r := r || ('H2_denuncia_aplicada=' || case when n = 1 then 'ok' else 'FALHOU(' || n || ')' end);
  begin
    perform public.conduta_aplicar_admin(sala, u[8],
      jsonb_build_object('motivo', 'atrapalhar', 'punicao', 'aviso', 'degrau', 1, 'tolerancia', false, 'contagem', 0), u[1], null);
    r := r || 'H3_aplica_sem_admin=FALHOU(aplicou)'::text;
  exception when others then
    r := r || ('H3_aplica_sem_admin=' || case when sqlerrm like 'conduta_sem_admin%' then 'ok' else 'FALHOU(' || sqlerrm || ')' end);
  end;
  n := public.conduta_descartar(sala, u[8], adm);
  r := r || ('H4_descarta=' || case
    when n = 1 and exists (select 1 from public.conduta_denuncias d where d.lobby_id = sala and d.denunciado_id = u[8] and d.status = 'descartada') then 'ok'
    else 'FALHOU(' || n || ')' end);

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
