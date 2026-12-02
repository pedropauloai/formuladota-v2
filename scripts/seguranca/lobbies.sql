-- Teste da segurança das salas e da fila (migration 222): a senha só para o elenco, a sala da fila fechada para o
-- criador, o elenco só em sala manual aberta e numa vaga válida, a fila sem MMR gravado, sem "casado" e sem apagar,
-- e o MMR só pelo servidor. Cria salas e linhas de teste e termina SEMPRE num erro proposital (RESULTADO: ...):
-- nada fica gravado. PASSA quando todos os itens dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Antes de aplicar a 222, junte o SQL dela antes deste arquivo, numa consulta só: o erro do fim desfaz os dois.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/lobbies.sql 4 10
do $$
declare
  u1 uuid; -- cria as duas salas e está no elenco da sala da fila
  u2 uuid; -- de fora: entra na sala manual e usa a fila
  manual uuid;
  fila uuid;
  quiz boolean := public.quiz_enabled();
  s text;
  n int;
  r text[] := '{}';
begin
  select p.id into u1 from public.profiles p
  where not coalesce(p.is_admin, false) and p.behavior_status = 'ok'
  order by p.id limit 1;
  select p.id into u2 from public.profiles p
  where not coalesce(p.is_admin, false) and p.behavior_status = 'ok' and p.id <> u1
    and not exists (select 1 from public.match_queue q where q.user_id = p.id and q.status = 'waiting')
  order by p.id limit 1;
  if u1 is null or u2 is null then raise exception 'RESULTADO: sem jogadores de teste'; end if;

  insert into public.lobbies (name, password, game_mode, status, created_by)
  values ('teste 222 manual', 'segredo-manual', 'all_pick', 'open', u1) returning id into manual;
  insert into public.lobbies (name, password, game_mode, status, created_by)
  values ('teste 222 fila', 'segredo-fila', 'all_pick', 'in_progress', u1) returning id into fila;
  insert into public.match_proposals (status, assignments, expires_at, lobby_id)
  values ('confirmed', jsonb_build_array(jsonb_build_object('user_id', u1)), now() + interval '1 minute', fila);
  insert into public.lobby_players (lobby_id, user_id, team, slot) values (fila, u1, 'radiant', 0);
  insert into public.match_queue (user_id, status) values (u2, 'waiting');

  -- A. Visitante.
  set local role anon;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  begin
    select l.password into s from public.lobbies l where l.id = manual;
    r := array_append(r, 'A1_visitante_le_senha=FALHOU(leu)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'A1_visitante_le_senha=ok'::text);
  end;
  begin
    select count(l.id) into n from public.lobbies l where l.id in (manual, fila);
    r := array_append(r, (case when n = 2 then 'A2_visitante_le_salas=ok' else 'A2_visitante_le_salas=FALHOU(' || n || ')' end)::text);
  exception when others then
    r := array_append(r, ('A2_visitante_le_salas=FALHOU(' || sqlerrm || ')')::text);
  end;
  begin
    s := public.senha_da_sala(manual);
    r := array_append(r, 'A3_visitante_pede_senha=FALHOU(chamou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'A3_visitante_pede_senha=ok'::text);
  end;

  -- B. Jogador de fora (u2).
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
  begin
    select l.password into s from public.lobbies l where l.id = manual;
    r := array_append(r, 'B1_logado_le_senha=FALHOU(leu)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B1_logado_le_senha=ok'::text);
  end;
  s := public.senha_da_sala(manual);
  r := array_append(r, (case when s is null then 'B2_senha_fora_do_elenco=ok' else 'B2_senha_fora_do_elenco=FALHOU(leu)' end)::text);
  begin
    insert into public.lobby_players (lobby_id, user_id, team, slot) values (fila, u2, 'radiant', 1);
    r := array_append(r, 'B3_entra_na_sala_da_fila=FALHOU(entrou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B3_entra_na_sala_da_fila=ok'::text);
  end;
  begin
    insert into public.lobby_players (lobby_id, user_id, team, slot) values (manual, u2, 'radiant', 7);
    r := array_append(r, 'B4_vaga_invalida=FALHOU(entrou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B4_vaga_invalida=ok'::text);
  end;
  if quiz then
    r := array_append(r, 'B5_a_B8=pulados(quiz ligado barra quem não tem doutrina)'::text);
  else
    begin
      insert into public.lobby_players (lobby_id, user_id, team, slot) values (manual, u2, 'radiant', 1);
      r := array_append(r, 'B5_entra_na_manual=ok'::text);
    exception when others then
      r := array_append(r, ('B5_entra_na_manual=FALHOU(' || sqlerrm || ')')::text);
    end;
    s := public.senha_da_sala(manual);
    r := array_append(r, (case when s = 'segredo-manual' then 'B6_senha_no_elenco=ok' else 'B6_senha_no_elenco=FALHOU(' || coalesce(s, 'nula') || ')' end)::text);
    begin
      update public.lobby_players set lobby_id = fila where lobby_id = manual and user_id = u2;
      r := array_append(r, 'B7_muda_de_sala=FALHOU(mudou)'::text);
    exception when insufficient_privilege then
      r := array_append(r, 'B7_muda_de_sala=ok'::text);
    end;
    begin
      update public.lobby_players set team = 'dire', slot = 2 where lobby_id = manual and user_id = u2;
      get diagnostics n = row_count;
      r := array_append(r, (case when n = 1 then 'B8_troca_de_vaga=ok' else 'B8_troca_de_vaga=FALHOU(' || n || ' linhas)' end)::text);
    exception when others then
      r := array_append(r, ('B8_troca_de_vaga=FALHOU(' || sqlerrm || ')')::text);
    end;
  end if;

  -- Fila.
  begin
    update public.match_queue set queue_mmr = 9999 where user_id = u2 and status = 'waiting';
    r := array_append(r, 'B9_grava_mmr_de_fila=FALHOU(gravou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B9_grava_mmr_de_fila=ok'::text);
  end;
  begin
    update public.match_queue set status = 'matched' where user_id = u2 and status = 'waiting';
    r := array_append(r, 'B10_marca_casado=FALHOU(marcou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B10_marca_casado=ok'::text);
  end;
  begin
    update public.match_queue set last_heartbeat = now(), roles = '[]'::jsonb where user_id = u2 and status = 'waiting';
    get diagnostics n = row_count;
    r := array_append(r, (case when n = 1 then 'B11_sinal_de_vida=ok' else 'B11_sinal_de_vida=FALHOU(' || n || ' linhas)' end)::text);
  exception when others then
    r := array_append(r, ('B11_sinal_de_vida=FALHOU(' || sqlerrm || ')')::text);
  end;
  begin
    update public.match_queue set status = 'cancelled' where user_id = u2 and status = 'waiting';
    get diagnostics n = row_count;
    r := array_append(r, (case when n = 1 then 'B12_sai_da_fila=ok' else 'B12_sai_da_fila=FALHOU(' || n || ' linhas)' end)::text);
  exception when others then
    r := array_append(r, ('B12_sai_da_fila=FALHOU(' || sqlerrm || ')')::text);
  end;
  begin
    update public.match_queue set status = 'waiting' where user_id = u2 and status = 'cancelled';
    get diagnostics n = row_count;
    r := array_append(r, (case when n = 0 then 'B13_reabre_cancelada=ok' else 'B13_reabre_cancelada=FALHOU(' || n || ' linhas)' end)::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B13_reabre_cancelada=ok'::text);
  end;
  begin
    insert into public.match_queue (user_id, status) values (u2, 'matched');
    r := array_append(r, 'B14_entra_casado=FALHOU(entrou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B14_entra_casado=ok'::text);
  end;
  begin
    insert into public.match_queue (user_id, status, queue_mmr) values (u2, 'waiting', 9999);
    r := array_append(r, 'B15_entra_com_mmr=FALHOU(entrou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B15_entra_com_mmr=ok'::text);
  end;
  begin
    insert into public.match_queue (user_id, roles, game_mode, game_modes, status)
    values (u2, '[]'::jsonb, 'all_pick', array['all_pick'], 'waiting');
    r := array_append(r, 'B16_entra_esperando=ok'::text);
  exception when others then
    r := array_append(r, ('B16_entra_esperando=FALHOU(' || sqlerrm || ')')::text);
  end;
  begin
    delete from public.match_queue where user_id = u2;
    r := array_append(r, 'B17_apaga_da_fila=FALHOU(apagou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B17_apaga_da_fila=ok'::text);
  end;
  begin
    perform public.apply_match_mmr(gen_random_uuid(), 1, '[]'::jsonb, null, null, null);
    r := array_append(r, 'B18_aplica_mmr=FALHOU(chamou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'B18_aplica_mmr=ok'::text);
  end;

  -- C. Criador da sala da fila (u1), que também está no elenco dela.
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
  begin
    update public.lobbies set name = 'renomeada' where id = fila;
    get diagnostics n = row_count;
    r := array_append(r, (case when n = 0 then 'C1_renomeia_sala_da_fila=ok' else 'C1_renomeia_sala_da_fila=FALHOU(renomeou)' end)::text);
  exception when insufficient_privilege then
    r := array_append(r, 'C1_renomeia_sala_da_fila=ok'::text);
  end;
  begin
    delete from public.lobbies where id = fila;
    get diagnostics n = row_count;
    r := array_append(r, (case when n = 0 then 'C2_apaga_sala_da_fila=ok' else 'C2_apaga_sala_da_fila=FALHOU(apagou)' end)::text);
  exception when insufficient_privilege then
    r := array_append(r, 'C2_apaga_sala_da_fila=ok'::text);
  end;
  s := public.senha_da_sala(fila);
  r := array_append(r, (case when s = 'segredo-fila' then 'C3_senha_do_criador=ok' else 'C3_senha_do_criador=FALHOU(' || coalesce(s, 'nula') || ')' end)::text);
  begin
    delete from public.lobby_players where lobby_id = fila and user_id = u1;
    get diagnostics n = row_count;
    r := array_append(r, (case when n = 0 then 'C4_sai_da_sala_da_fila=ok' else 'C4_sai_da_sala_da_fila=FALHOU(saiu)' end)::text);
  exception when insufficient_privilege then
    r := array_append(r, 'C4_sai_da_sala_da_fila=ok'::text);
  end;
  begin
    update public.lobbies set name = 'renomeada' where id = manual;
    get diagnostics n = row_count;
    r := array_append(r, (case when n = 1 then 'C5_renomeia_a_manual=ok' else 'C5_renomeia_a_manual=FALHOU(' || n || ' linhas)' end)::text);
  exception when others then
    r := array_append(r, ('C5_renomeia_a_manual=FALHOU(' || sqlerrm || ')')::text);
  end;
  begin
    update public.lobbies set status = 'completed' where id = manual;
    r := array_append(r, 'C6_grava_status_da_sala=FALHOU(gravou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'C6_grava_status_da_sala=ok'::text);
  end;

  raise exception 'RESULTADO: quiz=% %', quiz, array_to_string(r, ' ');
end $$;
