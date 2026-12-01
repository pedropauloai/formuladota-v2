-- 211_auditoria_admin_conta_apagada.sql: o registro do que o admin mudou sobrevive à conta apagada. Até
-- 01/12/2026 a auditoria (admin_audit_log) nunca recebeu linha: as ações gravavam numa coluna que não existe.
-- Corrigido o código, a chave para a pessoa alvo (sem regra ao apagar) passaria a travar a exclusão da conta
-- de quem teve o nick corrigido. A linha fica, com a pessoa em branco. A chave para o admin continua como
-- está: conta de admin com registro não se apaga sem decidir antes o que fazer com o registro.
-- Teste: scripts/seguranca/admin-auditoria.sql.

alter table public.admin_audit_log drop constraint if exists admin_audit_log_target_user_id_fkey;
alter table public.admin_audit_log add constraint admin_audit_log_target_user_id_fkey
  foreign key (target_user_id) references public.profiles (id) on delete set null;
