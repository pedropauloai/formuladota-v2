-- Teste de regressão da auditoria do admin (admin_audit_log, migration 211). Termina SEMPRE num erro
-- proposital (RESULTADO: ...), então a transação inteira volta e nada fica gravado.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql.mjs nyvbfdsxjpiwgdroptdi file scripts/seguranca/admin-auditoria.sql
do $$
declare
  adm uuid;
  alvo uuid;
  n int;
  r text[] := '{}';
begin
  select id into adm from public.profiles where is_admin order by created_at limit 1;
  select id into alvo from public.profiles where not coalesce(is_admin, false) order by id limit 1;
  if adm is null or alvo is null then
    raise exception 'RESULTADO: sem admin ou jogador para o teste';
  end if;

  -- AU1. O registro grava na coluna de quem fez, admin_user_id (até 01/12/2026 o código usava uma que não existe).
  begin
    insert into public.admin_audit_log (admin_user_id, target_user_id, action, reason, payload_after)
    values (adm, alvo, 'teste_auditoria', 'teste', '{"x": 1}');
    r := array_append(r, 'AU1_grava_com_admin_user_id=ok'::text);
  exception when others then
    r := array_append(r, ('AU1_grava_com_admin_user_id=FALHOU(' || sqlerrm || ')')::text);
  end;

  -- AU2 (migration 211). Apagar a conta do jogador não trava por causa do registro: a linha fica, sem a pessoa.
  select count(*) into n from pg_constraint where conname = 'admin_audit_log_target_user_id_fkey' and confdeltype = 'n';
  r := array_append(r, (case when n = 1 then 'AU2_conta_apagada_deixa_o_registro=ok' else 'AU2_conta_apagada_deixa_o_registro=FALHOU' end)::text);

  -- AU3 e AU4. Jogador logado não lê nem grava a auditoria.
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', alvo, 'role', 'authenticated')::text, true);
  select count(*) into n from public.admin_audit_log;
  r := array_append(r, (case when n = 0 then 'AU3_logado_nao_le=ok' else 'AU3_logado_nao_le=FALHOU(' || n || ')' end)::text);
  begin
    insert into public.admin_audit_log (admin_user_id, target_user_id, action, reason) values (alvo, alvo, 'forjado', 'x');
    r := array_append(r, 'AU4_logado_nao_grava=FALHOU(gravou)'::text);
  exception when insufficient_privilege then
    r := array_append(r, 'AU4_logado_nao_grava=ok'::text);
  when others then
    r := array_append(r, ('AU4_logado_nao_grava=FALHOU(' || sqlerrm || ')')::text);
  end;

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
