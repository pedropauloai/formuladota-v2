-- Teste da lista pública de quem quer jogar (migration 260, spec docs/enquete-liga.md): o aceite só existe em Sim de
-- conta e com a versão do aviso; a leitura pública devolve só o nick e a foto, só de quem aceitou naquela enquete,
-- sem banido, sem conta apagada, sem e-mail nem id do Discord, e nunca mais de 200; o voto antigo (as duas enquetes de
-- verdade) não aparece; visitante e logado não leem a tabela de votos. Cria votos numa enquete de teste e 205 contas
-- falsas, e termina SEMPRE num erro proposital (RESULTADO: ...): nada fica gravado. PASSA quando todos os itens dizem "=ok"; cada "=FALHOU" é uma
-- regressão. Sem a 260 os itens falham: para testar antes de aplicar, junte o SQL dela antes deste arquivo, numa
-- consulta só (o erro do fim desfaz os dois).
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/enquete-lista.sql 4 10
do $$
declare
  k constant text := 'teste_260_lista';
  aviso constant text := 'teste-260';
  ua uuid; -- Sim com aceite, o mais antigo
  ub uuid; -- Sim sem aceite (voto de antes da mudança)
  uc uuid; -- Talvez
  ud uuid; -- Sim com aceite, o mais recente
  ue uuid; -- banido, Sim com aceite
  aparelho constant text := 'd:0f9e8d7c-6b5a-4c3d-8e2f-1a0b9c8d7e6f';
  esperado_nick text;
  esperado_foto text;
  vazou int;
  aceites_reais int;
  primeiro jsonb;
  chaves text;
  n int;
  r text[] := '{}';
begin
  -- ua e ud têm e-mail e id do Discord: o item G confere que nenhum dos dois sai na leitura pública.
  select p.id into ua from public.profiles p
   where p.behavior_status is distinct from 'banned' and coalesce(btrim(p.username), '') <> ''
     and p.email is not null and p.discord_id is not null
   order by p.id limit 1;
  select p.id into ub from public.profiles p
   where p.behavior_status is distinct from 'banned' and p.id <> ua order by p.id limit 1;
  select p.id into uc from public.profiles p
   where p.behavior_status is distinct from 'banned' and p.id not in (ua, ub) order by p.id limit 1;
  select p.id into ud from public.profiles p
   where p.behavior_status is distinct from 'banned' and p.id not in (ua, ub, uc)
     and p.email is not null and p.discord_id is not null
     and exists (select 1 from public.steam_links s where s.user_id = p.id and coalesce(s.avatar_url, '') <> '')
   order by p.id limit 1;
  select p.id into ue from public.profiles p where p.behavior_status = 'banned' order by p.id limit 1;
  if ue is null then
    -- Sem banido na base: um perfil vira banido só dentro desta transação, que o erro do fim desfaz.
    select p.id into ue from public.profiles p where p.id not in (ua, ub, uc, ud) order by p.id limit 1;
    update public.profiles set behavior_status = 'banned' where id = ue;
  end if;
  if ua is null or ub is null or uc is null or ud is null or ue is null then
    raise exception 'RESULTADO: sem perfis de teste';
  end if;

  -- A. O desenho.
  r := array_append(r, (case when pg_get_function_result('public.quem_quer_jogar(text,integer)'::regprocedure) = 'TABLE(nick text, foto text)'
    then 'A1_devolve_so_nick_e_foto=ok' else 'A1_devolve_so_nick_e_foto=FALHOU(' || pg_get_function_result('public.quem_quer_jogar(text,integer)'::regprocedure) || ')' end)::text);
  r := array_append(r, (case when has_function_privilege('anon', 'public.quem_quer_jogar(text,integer)', 'execute')
      and has_function_privilege('authenticated', 'public.quem_quer_jogar(text,integer)', 'execute')
    then 'A2_leitura_publica_liberada=ok' else 'A2_leitura_publica_liberada=FALHOU' end)::text);
  r := array_append(r, (case when not has_table_privilege('anon', 'public.poll_votes', 'select')
      and not has_table_privilege('authenticated', 'public.poll_votes', 'select')
      and not has_table_privilege('authenticated', 'public.poll_votes', 'update')
    then 'A3_tabela_de_votos_fechada=ok' else 'A3_tabela_de_votos_fechada=FALHOU' end)::text);

  -- B. O aceite só em Sim de conta, sempre com a versão do aviso.
  begin
    insert into public.poll_votes (poll_key, voter_key, user_id, answer, lista_publica_em, lista_publica_aviso)
    values (k, aparelho, null, 'sim', now(), aviso);
    r := array_append(r, 'B1_visitante_com_aceite=FALHOU(gravou)'::text);
  exception when check_violation then
    r := array_append(r, 'B1_visitante_com_aceite=ok'::text);
  end;
  begin
    insert into public.poll_votes (poll_key, voter_key, user_id, answer, lista_publica_em, lista_publica_aviso)
    values (k, 'u:' || uc, uc, 'talvez', now(), aviso);
    r := array_append(r, 'B2_talvez_com_aceite=FALHOU(gravou)'::text);
  exception when check_violation then
    r := array_append(r, 'B2_talvez_com_aceite=ok'::text);
  end;
  begin
    insert into public.poll_votes (poll_key, voter_key, user_id, answer, lista_publica_em, lista_publica_aviso)
    values (k, 'u:' || uc, uc, 'sim', now(), null);
    r := array_append(r, 'B3_aceite_sem_aviso=FALHOU(gravou)'::text);
  exception when check_violation then
    r := array_append(r, 'B3_aceite_sem_aviso=ok'::text);
  end;

  insert into public.poll_votes (poll_key, voter_key, user_id, answer, lista_publica_em, lista_publica_aviso) values
    (k, 'u:' || ua, ua, 'sim', now() - interval '2 hours', aviso),
    (k, 'u:' || ub, ub, 'sim', null, null),
    (k, 'u:' || uc, uc, 'talvez', null, null),
    (k, 'u:' || ud, ud, 'sim', now() - interval '1 hour', aviso),
    (k, 'u:' || ue, ue, 'sim', now(), aviso),
    (k, aparelho, null, 'sim', null, null);
  r := array_append(r, 'B4_sim_de_conta_com_aceite=ok'::text);
  begin
    update public.poll_votes set answer = 'nao' where poll_key = k and voter_key = 'u:' || ud;
    r := array_append(r, 'B5_trocar_resposta_sem_tirar_o_aceite=FALHOU(gravou)'::text);
  exception when check_violation then
    r := array_append(r, 'B5_trocar_resposta_sem_tirar_o_aceite=ok'::text);
  end;

  select coalesce(nullif(btrim(p.username), ''), nullif(btrim(s.persona), ''), 'Jogador'),
         coalesce(nullif(s.avatar_url, ''), nullif(p.avatar_url, ''))
    into esperado_nick, esperado_foto
    from public.profiles p left join public.steam_links s on s.user_id = p.id where p.id = ud;

  -- C. Visitante.
  set local role anon;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  select count(*) into n from public.quem_quer_jogar(k);
  r := array_append(r, (case when n = 2 then 'C1_so_quem_aceitou=ok' else 'C1_so_quem_aceitou=FALHOU(' || n || ')' end)::text);
  select to_jsonb(q) into primeiro from public.quem_quer_jogar(k) q limit 1;
  select string_agg(x, ',' order by x) into chaves from jsonb_object_keys(primeiro) x;
  r := array_append(r, (case when chaves = 'foto,nick' then 'C2_so_nick_e_foto=ok' else 'C2_so_nick_e_foto=FALHOU(' || coalesce(chaves, 'nada') || ')' end)::text);
  r := array_append(r, (case when primeiro->>'nick' = esperado_nick and (primeiro->>'foto') is not distinct from esperado_foto
    then 'C3_mais_recente_primeiro_com_a_identidade_do_site=ok'
    else 'C3_mais_recente_primeiro_com_a_identidade_do_site=FALHOU(' || coalesce(primeiro::text, 'nada') || ')' end)::text);
  begin
    select count(*) into n from public.poll_votes where poll_key = k;
    r := array_append(r, 'C4_visitante_le_votos=FALHOU(leu)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'C4_visitante_le_votos=ok'::text);
  end;
  select count(*) into n from public.quem_quer_jogar(k, 1);
  r := array_append(r, (case when n = 1 then 'C5_limite=ok' else 'C5_limite=FALHOU(' || n || ')' end)::text);
  select count(*) into n from public.quem_quer_jogar(k, 0);
  r := array_append(r, (case when n = 1 then 'C6_limite_minimo=ok' else 'C6_limite_minimo=FALHOU(' || n || ')' end)::text);
  select count(*) into n from public.quem_quer_jogar('x''; drop table public.poll_votes; --');
  r := array_append(r, (case when n = 0 then 'C7_chave_fora_do_formato=ok' else 'C7_chave_fora_do_formato=FALHOU(' || n || ')' end)::text);

  -- D. Logado (quem votou sem aceite não se vê na lista e não lê a tabela).
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  select count(*) into n from public.quem_quer_jogar(k);
  r := array_append(r, (case when n = 2 then 'D1_logado_le_a_lista=ok' else 'D1_logado_le_a_lista=FALHOU(' || n || ')' end)::text);
  begin
    update public.poll_votes set lista_publica_em = now(), lista_publica_aviso = aviso where poll_key = k and voter_key = 'u:' || ub;
    r := array_append(r, 'D2_logado_se_poe_na_lista_direto=FALHOU(gravou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'D2_logado_se_poe_na_lista_direto=ok'::text);
  end;

  -- E. Conta apagada: o on delete set null passa no check e a pessoa sai da lista.
  reset role;
  begin
    update public.poll_votes set user_id = null where poll_key = k and voter_key = 'u:' || ua;
    set local role anon;
    select count(*) into n from public.quem_quer_jogar(k);
    r := array_append(r, (case when n = 1 then 'E1_conta_apagada_sai_da_lista=ok' else 'E1_conta_apagada_sai_da_lista=FALHOU(' || n || ')' end)::text);
  exception when others then
    r := array_append(r, ('E1_conta_apagada_sai_da_lista=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- F. A chave: o aceite de uma enquete não aparece em outra, e nas enquetes de verdade só sai quem aceitou.
  reset role;
  insert into public.poll_votes (poll_key, voter_key, user_id, answer, lista_publica_em, lista_publica_aviso)
  values ('teste_260_outra', 'u:' || uc, uc, 'sim', now(), aviso);
  select count(*) into aceites_reais from public.poll_votes v join public.profiles p on p.id = v.user_id
   where v.poll_key = 'liga_gratis_24h' and v.answer = 'sim' and v.lista_publica_em is not null
     and p.behavior_status is distinct from 'banned';
  set local role anon;
  select count(*) into n from public.quem_quer_jogar(k) q
   where q.nick = (select coalesce(nullif(btrim(p.username), ''), 'Jogador') from public.profiles p where p.id = uc);
  r := array_append(r, (case when n = 0 then 'F1_aceite_de_outra_enquete_nao_vaza=ok' else 'F1_aceite_de_outra_enquete_nao_vaza=FALHOU(' || n || ')' end)::text);
  select count(*) into n from public.quem_quer_jogar('teste_260_outra');
  r := array_append(r, (case when n = 1 then 'F2_cada_enquete_com_a_sua_lista=ok' else 'F2_cada_enquete_com_a_sua_lista=FALHOU(' || n || ')' end)::text);
  select count(*) into n from public.quem_quer_jogar('liga_formuladota', 200);
  r := array_append(r, (case when n = 0 then 'F3_votos_da_enquete_antiga_nunca_aparecem=ok' else 'F3_votos_da_enquete_antiga_nunca_aparecem=FALHOU(' || n || ')' end)::text);
  select count(*) into n from public.quem_quer_jogar('liga_gratis_24h', 200);
  r := array_append(r, (case when n = aceites_reais then 'F4_na_enquete_nova_so_quem_aceitou=ok(' || n || ')' else 'F4_na_enquete_nova_so_quem_aceitou=FALHOU(' || n || ' de ' || aceites_reais || ')' end)::text);

  -- G. Nada sensível: nenhum valor devolvido é o e-mail ou o id do Discord de quem está na lista.
  reset role;
  select count(*) into vazou
    from public.quem_quer_jogar(k) q
    cross join public.profiles p
   where p.id in (ua, ud)
     and (q.nick in (p.email, p.discord_id)
          or strpos(coalesce(q.foto, ''), p.email) > 0
          or strpos(coalesce(q.foto, ''), p.discord_id) > 0);
  r := array_append(r, (case when vazou = 0 then 'G1_sem_email_e_sem_id_do_discord=ok' else 'G1_sem_email_e_sem_id_do_discord=FALHOU(' || vazou || ')' end)::text);

  -- H. O teto: 205 contas falsas aceitando, e a leitura pública devolve no máximo 200 (e 100 sem limite).
  with novos as (
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
           'teste260.' || g || '@exemplo.invalid', jsonb_build_object('full_name', 'Teste 260 ' || g), now(), now()
      from generate_series(1, 205) g
    returning id
  )
  insert into public.poll_votes (poll_key, voter_key, user_id, answer, lista_publica_em, lista_publica_aviso)
  select 'teste_260_teto', 'u:' || id, id, 'sim', now(), aviso from novos;
  set local role anon;
  select count(*) into n from public.quem_quer_jogar('teste_260_teto', 100000);
  r := array_append(r, (case when n = 200 then 'H1_teto_de_200=ok' else 'H1_teto_de_200=FALHOU(' || n || ')' end)::text);
  select count(*) into n from public.quem_quer_jogar('teste_260_teto', null);
  r := array_append(r, (case when n = 100 then 'H2_sem_limite_vem_100=ok' else 'H2_sem_limite_vem_100=FALHOU(' || n || ')' end)::text);
  select count(*) into n from public.quem_quer_jogar('teste_260_teto', -5);
  r := array_append(r, (case when n = 1 then 'H3_limite_negativo_vem_1=ok' else 'H3_limite_negativo_vem_1=FALHOU(' || n || ')' end)::text);

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
