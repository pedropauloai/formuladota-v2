// Registro do que o admin mudou (admin_audit_log), usado pelo painel de usuários, pelos PROs e pela sala.
// Até 01/12/2026 as ações gravavam numa coluna que a tabela não tem (actor_user_id) e engoliam a recusa:
// a tabela nunca recebeu uma linha. Agora o tipo da tabela confere a coluna, e a recusa fica no log.

import "server-only";
import type { createServiceClient } from "@/lib/supabase/service";
import type { Json } from "@/types/database";

type Servico = ReturnType<typeof createServiceClient>;

export interface Auditoria {
  actorId: string;
  targetUserId: string | null;
  action: string;
  reason: string;
  payloadBefore?: Record<string, unknown>;
  payloadAfter?: Record<string, unknown>;
}

/** Grava o registro; a falha do banco não desfaz a ação do admin, só fica no log do servidor. */
export async function gravarAuditoria(service: Servico, a: Auditoria): Promise<void> {
  const { error } = await service.from("admin_audit_log").insert({
    admin_user_id: a.actorId,
    target_user_id: a.targetUserId,
    action: a.action,
    reason: a.reason,
    payload_before: (a.payloadBefore ?? null) as Json,
    payload_after: (a.payloadAfter ?? null) as Json,
  });
  if (error) console.error("[admin/auditoria] não gravou", a.action, error.message);
}
