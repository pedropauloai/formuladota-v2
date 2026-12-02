-- Teste do chat global (migration 300, spec docs/comunicacao/chat-global.md): RLS nas quatro tabelas; visitante não lê
-- nem escreve nada; logado não escreve direto em tabela nenhuma nem chama as funções; a escrita pela chave de serviço
-- confere a conta (banido não escreve), o silêncio (1 hora, para sempre, vencido e tirado), o ritmo de 3 s e a repetição
-- em 5 minutos; a linha pública (leitura e Broadcast) leva só id, autor, nick, foto, texto e hora, num canal privado que
-- o navegador só ouve; apagar, silenciar e descartar só para admin, com o registro; a denúncia (própria, repetida, mais de
-- 5 na hora); a guarda de 30 dias e de 5.000 mensagens. Usa perfis reais mudados só dentro da transação, que termina
-- SEMPRE num erro proposital (RESULTADO: ...): nada fica gravado e nada vai ao Realtime. PASSA quando todos os itens
-- dizem "=ok"; cada "=FALHOU" é uma regressão. Sem a 300 o bloco quebra: para testar antes de aplicar, junte o SQL dela
-- antes deste arquivo, numa consulta só (o erro do fim desfaz os dois).
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/chat-global.sql 4 10
do $$
declare
  tabelas constant text[] := array['chat_global_mensagens', 'chat_global_silencios', 'chat_global_denuncias', 'chat_global_moderacao'];
  ua uuid;   -- quem escreve
  ub uuid;   -- quem denuncia
  uadm uuid; -- admin
  uban uuid; -- banido
  r text[] := '{}';
  res jsonb;
  linha jsonb;
  chaves text;
  t text;
  n int;
  ok boolean;
  id1 bigint;
  id2 bigint;
  sil uuid;
  esperado_nick text;
  esperado_foto text;
  vazou int;
  negados int;
begin
  select p.id into uadm from public.profiles p where p.is_admin order by p.id limit 1;
  select p.id into ua from public.profiles p
   where not p.is_admin and p.behavior_status = 'ok' and coalesce(btrim(p.username), '') <> ''
     and p.email is not null and p.discord_id is not null
   order by p.id limit 1;
  select p.id into ub from public.profiles p
   where not p.is_admin and p.behavior_status = 'ok' and p.id <> ua order by p.id limit 1;
  select p.id into uban from public.profiles p where not p.is_admin and p.id not in (ua, ub) order by p.id limit 1;
  if ua is null or ub is null or uadm is null or uban is null then
    raise exception 'RESULTADO: sem perfis de teste';
  end if;
  -- Começo limpo, só dentro desta transação: sem mensagem, silêncio nem denúncia de quem o teste usa.
  update public.profiles set behavior_status = 'banned' where id = uban;
  delete from public.chat_global_mensagens where is_test or autor_id in (ua, ub, uadm, uban);
  delete from public.chat_global_silencios where user_id in (ua, ub, uadm, uban);
  delete from public.chat_global_denuncias where denunciante_id in (ua, ub, uadm, uban);
  select coalesce(nullif(btrim(p.username), ''), nullif(btrim(s.persona), ''), 'Jogador'),
         coalesce(nullif(s.avatar_url, ''), nullif(p.avatar_url, ''))
    into esperado_nick, esperado_foto
    from public.profiles p left join public.steam_links s on s.user_id = p.id where p.id = ua;

  -- A. O desenho.
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
   where s.nspname = 'public' and c.relname = any (tabelas) and c.relrowsecurity;
  r := array_append(r, (case when n = 4 then 'A1_rls_nas_quatro_tabelas=ok' else 'A1_rls_nas_quatro_tabelas=FALHOU(' || n || ')' end)::text);
  select count(*) into n from unnest(tabelas) tb, unnest(array['select', 'insert', 'update', 'delete', 'truncate']) pr
   where has_table_privilege('anon', 'public.' || tb, pr);
  r := array_append(r, (case when n = 0 then 'A2_visitante_sem_privilegio_nas_tabelas=ok' else 'A2_visitante_sem_privilegio_nas_tabelas=FALHOU(' || n || ')' end)::text);
  select count(*) into n from unnest(tabelas) tb, unnest(array['insert', 'update', 'delete', 'truncate']) pr
   where has_table_privilege('authenticated', 'public.' || tb, pr);
  r := array_append(r, (case when n = 0 then 'A3_logado_sem_escrita_nas_tabelas=ok' else 'A3_logado_sem_escrita_nas_tabelas=FALHOU(' || n || ')' end)::text);
  select string_agg(p.proname, ',' order by p.proname) into t from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and (p.proname like 'chat\_global\_%' or p.proname like '\_chat\_global\_%')
     and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'));
  r := array_append(r, (case when t is null then 'A4_funcoes_so_da_chave_de_servico=ok' else 'A4_funcoes_so_da_chave_de_servico=FALHOU(' || t || ')' end)::text);
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and (p.proname like 'chat\_global\_%' or p.proname like '\_chat\_global\_%')
     and has_function_privilege('service_role', p.oid, 'execute');
  r := array_append(r, (case when n = 12 then 'A5_doze_funcoes_para_o_servidor=ok' else 'A5_doze_funcoes_para_o_servidor=FALHOU(' || n || ')' end)::text);
  select count(*) into n from public.feature_flags where key in ('chat_global', 'chat_global_e2e');
  r := array_append(r, (case when n = 2 then 'A6_chave_e_linha_de_teste_existem=ok' else 'A6_chave_e_linha_de_teste_existem=FALHOU(' || n || ')' end)::text);
  select count(*) into n from pg_policies
   where schemaname = 'realtime' and tablename = 'messages' and policyname = 'chat_global_ouvir' and cmd = 'SELECT'
     and roles @> array['anon', 'authenticated']::name[];
  r := array_append(r, (case when n = 1 then 'A7_visitante_e_logado_ouvem_o_canal=ok' else 'A7_visitante_e_logado_ouvem_o_canal=FALHOU(' || n || ')' end)::text);
  select count(*) into n from pg_policies
   where schemaname = 'realtime' and tablename = 'messages' and cmd <> 'SELECT'
     and (coalesce(qual, '') || coalesce(with_check, '')) like '%chat-global%';
  r := array_append(r, (case when n = 0 then 'A8_navegador_nao_publica_no_canal=ok' else 'A8_navegador_nao_publica_no_canal=FALHOU(' || n || ')' end)::text);

  -- B. Visitante.
  set local role anon;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  begin
    insert into public.chat_global_mensagens (autor_id, texto, chave) values (ua, 'oi', 'oi');
    r := array_append(r, 'B1_visitante_grava_direto=FALHOU(gravou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B1_visitante_grava_direto=ok'::text);
  end;
  begin
    perform public.chat_global_enviar(ua, 'oi', 'oi', true);
    r := array_append(r, 'B2_visitante_chama_a_escrita=FALHOU(chamou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B2_visitante_chama_a_escrita=ok'::text);
  end;
  begin
    select count(*) into n from public.chat_global_mensagens;
    r := array_append(r, 'B3_visitante_le_a_tabela=FALHOU(leu)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B3_visitante_le_a_tabela=ok'::text);
  end;
  begin
    perform public.chat_global_recentes(false, 50);
    r := array_append(r, 'B4_visitante_le_pela_funcao_do_servidor=FALHOU(leu)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B4_visitante_le_pela_funcao_do_servidor=ok'::text);
  end;
  negados := 0;
  begin select count(*) into n from public.chat_global_silencios; exception when insufficient_privilege then negados := negados + 1; end;
  begin select count(*) into n from public.chat_global_denuncias; exception when insufficient_privilege then negados := negados + 1; end;
  begin select count(*) into n from public.chat_global_moderacao; exception when insufficient_privilege then negados := negados + 1; end;
  r := array_append(r, (case when negados = 3 then 'B5_visitante_nao_le_silencio_denuncia_nem_registro=ok' else 'B5_visitante_nao_le_silencio_denuncia_nem_registro=FALHOU(' || negados || ')' end)::text);

  -- C. Logado comum.
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  begin
    insert into public.chat_global_mensagens (autor_id, texto, chave) values (ua, 'oi', 'oi');
    r := array_append(r, 'C1_logado_grava_direto=FALHOU(gravou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'C1_logado_grava_direto=ok'::text);
  end;
  begin
    perform public.chat_global_enviar(ua, 'oi', 'oi', true);
    r := array_append(r, 'C2_logado_chama_a_escrita=FALHOU(chamou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'C2_logado_chama_a_escrita=ok'::text);
  end;
  begin
    insert into public.chat_global_silencios (user_id, duracao, ate) values (ub, '1h', now() + interval '1 hour');
    r := array_append(r, 'C3_logado_silencia_alguem=FALHOU(gravou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'C3_logado_silencia_alguem=ok'::text);
  end;
  begin
    perform public.chat_global_apagar(ua, 1, '');
    r := array_append(r, 'C4_logado_chama_o_apagar=FALHOU(chamou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'C4_logado_chama_o_apagar=ok'::text);
  end;

  -- D. A escrita pela chave de serviço (o servidor, depois de conferir a sessão).
  reset role;
  set local role service_role;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  res := public.chat_global_enviar(ua, '  Bom dia, galera  ', 'bom dia galera', true);
  linha := res -> 'linha';
  id1 := (linha ->> 'id')::bigint;
  r := array_append(r, (case when (res ->> 'ok')::boolean and id1 is not null then 'D1_escreve_pelo_servidor=ok' else 'D1_escreve_pelo_servidor=FALHOU(' || res::text || ')' end)::text);
  select string_agg(k, ',' order by k) into chaves from jsonb_object_keys(linha) k;
  r := array_append(r, (case when chaves = 'autorId,em,foto,id,nick,texto' then 'D2_linha_so_com_o_publico=ok' else 'D2_linha_so_com_o_publico=FALHOU(' || coalesce(chaves, 'nada') || ')' end)::text);
  r := array_append(r, (case when linha ->> 'nick' = esperado_nick and (linha ->> 'foto') is not distinct from esperado_foto
      and linha ->> 'texto' = 'Bom dia, galera' and (linha ->> 'autorId')::uuid = ua
    then 'D3_identidade_do_site_e_texto_aparado=ok' else 'D3_identidade_do_site_e_texto_aparado=FALHOU(' || linha::text || ')' end)::text);
  reset role;
  select count(*) into n from realtime.messages m
   where m.topic = 'chat-global-teste' and m.event = 'mensagem' and m.private and m.extension = 'broadcast'
     and (m.payload ->> 'id')::bigint = id1
     and (select string_agg(k, ',' order by k) from jsonb_object_keys(m.payload) k) = 'autorId,em,foto,id,nick,texto';
  r := array_append(r, (case when n = 1 then 'D4_broadcast_privado_so_com_o_publico=ok' else 'D4_broadcast_privado_so_com_o_publico=FALHOU(' || n || ')' end)::text);
  select count(*) into vazou from realtime.messages m cross join public.profiles p
   where m.topic like 'chat-global%' and p.id = ua
     and (strpos(m.payload::text, coalesce(p.email, '@@')) > 0 or strpos(m.payload::text, coalesce(p.discord_id, '@@')) > 0);
  r := array_append(r, (case when vazou = 0 then 'D5_sem_email_e_sem_id_do_discord=ok' else 'D5_sem_email_e_sem_id_do_discord=FALHOU(' || vazou || ')' end)::text);

  set local role service_role;
  res := public.chat_global_enviar(ua, 'outra coisa', 'outra coisa', true);
  r := array_append(r, (case when res ->> 'motivo' = 'ritmo' and (res ->> 'espera_ms')::int between 1 and 3000 then 'D6_ritmo_de_3_segundos=ok' else 'D6_ritmo_de_3_segundos=FALHOU(' || res::text || ')' end)::text);
  reset role;
  update public.chat_global_mensagens set criada_em = criada_em - interval '10 seconds' where id = id1;
  set local role service_role;
  res := public.chat_global_enviar(ua, 'BOM DIA, GALERA!!', 'bom dia galera', true);
  r := array_append(r, (case when res ->> 'motivo' = 'repetida' then 'D7_repetida_em_5_minutos=ok' else 'D7_repetida_em_5_minutos=FALHOU(' || res::text || ')' end)::text);
  reset role;
  update public.chat_global_mensagens set criada_em = criada_em - interval '6 minutes' where id = id1;
  set local role service_role;
  res := public.chat_global_enviar(ua, 'Bom dia, galera', 'bom dia galera', true);
  id2 := (res -> 'linha' ->> 'id')::bigint;
  r := array_append(r, (case when (res ->> 'ok')::boolean then 'D8_repetir_depois_de_5_minutos=ok' else 'D8_repetir_depois_de_5_minutos=FALHOU(' || res::text || ')' end)::text);
  res := public.chat_global_enviar(uban, 'oi', 'oi', true);
  r := array_append(r, (case when res ->> 'motivo' = 'conta_bloqueada' then 'D9_banido_nao_escreve=ok' else 'D9_banido_nao_escreve=FALHOU(' || res::text || ')' end)::text);
  res := public.chat_global_enviar(ub, repeat('x', 301), 'x', true);
  r := array_append(r, (case when res ->> 'motivo' = 'tamanho' then 'D10_mais_de_300_letras=ok' else 'D10_mais_de_300_letras=FALHOU(' || res::text || ')' end)::text);
  res := public.chat_global_enviar(ub, '   ', '', true);
  r := array_append(r, (case when res ->> 'motivo' = 'tamanho' then 'D11_vazia=ok' else 'D11_vazia=FALHOU(' || res::text || ')' end)::text);

  -- E. Silêncio.
  begin
    perform public.chat_global_silenciar(ub, ua, '1h', 'teste', null, false, true);
    r := array_append(r, 'E1_quem_nao_e_admin_silencia=FALHOU(silenciou)'::text);
  exception when raise_exception then
    r := array_append(r, (case when sqlerrm = 'chat_global_so_admin' then 'E1_quem_nao_e_admin_silencia=ok' else 'E1_quem_nao_e_admin_silencia=FALHOU(' || sqlerrm || ')' end)::text);
  end;
  res := public.chat_global_silenciar(uadm, uadm, '1h', 'teste', null, false, true);
  r := array_append(r, (case when res ->> 'motivo' = 'alvo_admin' then 'E2_admin_nao_e_silenciado=ok' else 'E2_admin_nao_e_silenciado=FALHOU(' || res::text || ')' end)::text);
  res := public.chat_global_silenciar(uadm, ub, '1h', 'teste', id2, true, true);
  r := array_append(r, (case when res ->> 'motivo' = 'mensagem_de_outro' then 'E3_silencio_nao_apaga_mensagem_de_outro=ok' else 'E3_silencio_nao_apaga_mensagem_de_outro=FALHOU(' || res::text || ')' end)::text);
  res := public.chat_global_silenciar(uadm, ua, '1h', 'teste', null, false, true);
  sil := (res ->> 'id')::uuid;
  r := array_append(r, (case when (res ->> 'ok')::boolean and abs(extract(epoch from ((res ->> 'ate')::timestamptz - (now() + interval '1 hour')))) < 120
    then 'E4_silencio_de_1_hora=ok' else 'E4_silencio_de_1_hora=FALHOU(' || res::text || ')' end)::text);
  reset role;
  update public.chat_global_mensagens set criada_em = criada_em - interval '1 minute' where autor_id = ua;
  set local role service_role;
  res := public.chat_global_enviar(ua, 'estou silenciado?', 'estou silenciado', true);
  r := array_append(r, (case when res ->> 'motivo' = 'silenciado' and (res ->> 'ate') is not null then 'E5_silenciado_nao_escreve=ok' else 'E5_silenciado_nao_escreve=FALHOU(' || res::text || ')' end)::text);
  res := public.chat_global_silenciar(uadm, ua, 'sempre', 'teste', null, false, true);
  res := public.chat_global_enviar(ua, 'e agora?', 'e agora', true);
  r := array_append(r, (case when res ->> 'motivo' = 'silenciado' and res -> 'ate' = 'null'::jsonb then 'E6_silencio_para_sempre=ok' else 'E6_silencio_para_sempre=FALHOU(' || res::text || ')' end)::text);
  reset role;
  select count(*) into n from public.chat_global_silencios where user_id = ua and revogado_em is null;
  r := array_append(r, (case when n = 1 then 'E7_o_novo_silencio_toma_o_lugar=ok' else 'E7_o_novo_silencio_toma_o_lugar=FALHOU(' || n || ')' end)::text);
  select id into sil from public.chat_global_silencios where user_id = ua and revogado_em is null;
  set local role service_role;
  ok := public.chat_global_remover_silencio(uadm, sil);
  res := public.chat_global_enviar(ua, 'voltei', 'voltei', true);
  r := array_append(r, (case when ok and (res ->> 'ok')::boolean then 'E8_tirar_o_silencio_libera=ok' else 'E8_tirar_o_silencio_libera=FALHOU(' || res::text || ')' end)::text);
  reset role;
  update public.chat_global_mensagens set criada_em = criada_em - interval '1 minute' where autor_id = ua;
  insert into public.chat_global_silencios (user_id, duracao, ate, criado_por, criado_em, is_test)
  values (ua, '1h', now() - interval '1 minute', uadm, now() - interval '61 minutes', true);
  set local role service_role;
  res := public.chat_global_enviar(ua, 'o prazo passou', 'o prazo passou', true);
  r := array_append(r, (case when (res ->> 'ok')::boolean then 'E9_silencio_vencido_nao_trava=ok' else 'E9_silencio_vencido_nao_trava=FALHOU(' || res::text || ')' end)::text);
  reset role;
  select count(*) into n from public.chat_global_moderacao where alvo_id = ua and admin_id = uadm and acao in ('silenciar', 'remover_silencio');
  r := array_append(r, (case when n = 3 then 'E10_silencios_no_registro=ok' else 'E10_silencios_no_registro=FALHOU(' || n || ')' end)::text);

  -- F. Denúncia e apagar.
  set local role service_role;
  t := public.chat_global_denunciar(ua, id2, 'spam', '');
  r := array_append(r, (case when t = 'propria' then 'F1_nao_denuncia_a_propria=ok' else 'F1_nao_denuncia_a_propria=FALHOU(' || t || ')' end)::text);
  t := public.chat_global_denunciar(ub, id2, 'assedio', 'teste');
  r := array_append(r, (case when t = 'ok' then 'F2_denuncia=ok' else 'F2_denuncia=FALHOU(' || t || ')' end)::text);
  t := public.chat_global_denunciar(ub, id2, 'spam', '');
  r := array_append(r, (case when t = 'ja_denunciou' then 'F3_uma_por_mensagem=ok' else 'F3_uma_por_mensagem=FALHOU(' || t || ')' end)::text);
  reset role;
  insert into public.chat_global_denuncias (mensagem_id, autor_id, denunciante_id, texto, motivo, is_test)
  select -g, ua, ub, 'x', 'spam', true from generate_series(1, 4) g;
  set local role service_role;
  t := public.chat_global_denunciar(ub, id1, 'spam', '');
  r := array_append(r, (case when t = 'denuncias_demais' then 'F4_ate_5_por_hora=ok' else 'F4_ate_5_por_hora=FALHOU(' || t || ')' end)::text);
  begin
    perform public.chat_global_apagar(ub, id2, '');
    r := array_append(r, 'F5_quem_nao_e_admin_apaga=FALHOU(apagou)'::text);
  exception when raise_exception then
    r := array_append(r, 'F5_quem_nao_e_admin_apaga=ok'::text);
  end;
  ok := public.chat_global_apagar(uadm, id2, 'teste');
  reset role;
  select count(*) into n from public.chat_global_mensagens where id = id2;
  select count(*) into vazou from public.chat_global_moderacao where acao = 'apagar' and mensagem_id = id2 and admin_id = uadm and texto = 'Bom dia, galera';
  r := array_append(r, (case when ok and n = 0 and vazou = 1 then 'F6_admin_apaga_com_a_copia_no_registro=ok' else 'F6_admin_apaga_com_a_copia_no_registro=FALHOU(' || n || ',' || vazou || ')' end)::text);
  select count(*) into n from public.chat_global_denuncias where mensagem_id = id2 and status = 'resolvida' and resolvida_por = uadm;
  r := array_append(r, (case when n = 1 then 'F7_a_denuncia_da_apagada_fica_resolvida=ok' else 'F7_a_denuncia_da_apagada_fica_resolvida=FALHOU(' || n || ')' end)::text);
  select count(*) into n from realtime.messages m
   where m.topic = 'chat-global-teste' and m.event = 'apagada' and m.private and m.payload = jsonb_build_object('id', id2);
  r := array_append(r, (case when n = 1 then 'F8_broadcast_da_apagada_so_com_o_id=ok' else 'F8_broadcast_da_apagada_so_com_o_id=FALHOU(' || n || ')' end)::text);
  set local role service_role;
  select d.id into sil from public.chat_global_denuncias d where d.mensagem_id = -1;
  ok := public.chat_global_descartar_denuncia(uadm, sil);
  reset role;
  select count(*) into n from public.chat_global_moderacao where acao = 'descartar_denuncia' and admin_id = uadm;
  r := array_append(r, (case when ok and n = 1 then 'F9_descartar_fica_no_registro=ok' else 'F9_descartar_fica_no_registro=FALHOU(' || n || ')' end)::text);

  -- G. Leitura do servidor: só o ambiente pedido, da mais velha para a mais nova, só com o público.
  set local role service_role;
  res := public.chat_global_recentes(true, 50);
  select string_agg(distinct k, ',' order by k) into chaves from jsonb_array_elements(res) e, jsonb_object_keys(e) k;
  r := array_append(r, (case when chaves = 'autorId,em,foto,id,nick,texto' then 'G1_leitura_so_com_o_publico=ok' else 'G1_leitura_so_com_o_publico=FALHOU(' || coalesce(chaves, 'nada') || ')' end)::text);
  r := array_append(r, (case when jsonb_array_length(res) = 3 and (res -> 0 ->> 'id')::bigint = id1
      and (res -> 0 ->> 'id')::bigint < (res -> 2 ->> 'id')::bigint
      and not exists (select 1 from jsonb_array_elements(res) e where (e ->> 'id')::bigint = id2)
    then 'G2_ordem_e_sem_a_apagada=ok' else 'G2_ordem_e_sem_a_apagada=FALHOU(' || jsonb_array_length(res) || ')' end)::text);
  res := public.chat_global_recentes(false, 100);
  select count(*) into n from jsonb_array_elements(res) e where (e ->> 'id')::bigint in (select m.id from public.chat_global_mensagens m where m.is_test);
  r := array_append(r, (case when n = 0 then 'G3_producao_nao_ve_o_teste=ok' else 'G3_producao_nao_ve_o_teste=FALHOU(' || n || ')' end)::text);
  res := public.chat_global_recentes(true, 1);
  r := array_append(r, (case when jsonb_array_length(res) = 1 then 'G4_limite=ok' else 'G4_limite=FALHOU(' || jsonb_array_length(res) || ')' end)::text);

  -- H. Registro da lista de palavras: uma linha por pessoa a cada minuto.
  ok := public.chat_global_registrar_bloqueio(ub, array['lixo'], true);
  r := array_append(r, (case when ok and not public.chat_global_registrar_bloqueio(ub, array['lixo'], true) then 'H1_bloqueio_uma_vez_por_minuto=ok' else 'H1_bloqueio_uma_vez_por_minuto=FALHOU' end)::text);
  reset role;
  select count(*) into n from public.chat_global_moderacao where alvo_id = ub and acao = 'palavra_bloqueada' and detalhe -> 'termos' = '["lixo"]'::jsonb and texto is null;
  r := array_append(r, (case when n = 1 then 'H2_bloqueio_so_com_os_termos=ok' else 'H2_bloqueio_so_com_os_termos=FALHOU(' || n || ')' end)::text);

  -- I. A guarda: 30 dias e, em cada ambiente, as 5.000 mais novas.
  update public.chat_global_mensagens set criada_em = now() - interval '31 days' where id = id1;
  insert into public.chat_global_mensagens (autor_id, texto, chave, is_test, criada_em)
  select ub, 'lote ' || g, 'lote ' || g, true, now() - interval '1 hour' from generate_series(1, 5003) g;
  set local role service_role;
  res := public.chat_global_limpar();
  reset role;
  select count(*) into n from public.chat_global_mensagens where is_test;
  r := array_append(r, (case when (res ->> 'antigas')::int >= 1 and (res ->> 'excesso')::int = 5 and n = 5000
      and not exists (select 1 from public.chat_global_mensagens where id = id1)
    then 'I1_guarda_de_30_dias_e_5000=ok' else 'I1_guarda_de_30_dias_e_5000=FALHOU(' || res::text || ',' || n || ')' end)::text);
  -- Depois da de 31 dias, sobram 5.005 de teste: saem as 5 mais velhas (as duas de ua e os lotes 1 a 3); o lote 4 fica.
  select count(*) into n from public.chat_global_mensagens where is_test and texto in ('voltei', 'o prazo passou', 'lote 1', 'lote 2', 'lote 3');
  select count(*) into negados from public.chat_global_mensagens where is_test and texto = 'lote 4';
  r := array_append(r, (case when n = 0 and negados = 1 then 'I2_saem_as_mais_velhas=ok' else 'I2_saem_as_mais_velhas=FALHOU(' || n || ',' || negados || ')' end)::text);

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
