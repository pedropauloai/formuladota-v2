// Arrependimento do pacote pelo site (spec: docs/loja/shards.md, decisão 9). Ordem: o banco confere a regra e
// segura os Shards; o Mercado Pago estorna com a chave da tentativa; o pedido vira reembolsado. Recusou: os Shards
// voltam. Sem resposta: os Shards ficam segurados e o próximo toque repete o estorno com a mesma chave.

import "server-only";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/service";
import { estornarPagamento } from "./estorno";

export type MotivoSemDevolucaoServidor = "pedido" | "devolvido" | "status" | "prazo" | "gasto" | "recusado" | "sem_resposta";

export type DevolucaoResult = { ok: true; valorCents: number; shards: number } | { ok: false; motivo: MotivoSemDevolucaoServidor };

const seguroSchema = z.union([
  z.object({
    ok: z.literal(true),
    tentativa: z.number().int().min(1),
    mp_payment_id: z.string().min(1),
    valor_cents: z.number().int(),
    shards: z.number().int(),
  }),
  z.object({ ok: z.literal(false), motivo: z.enum(["pedido", "devolvido", "status", "prazo", "gasto"]) }),
]);

/** Chave de idempotência do estorno: a mesma tentativa nunca devolve duas vezes. */
export function chaveDoEstorno(orderId: string, tentativa: number): string {
  return `shards-devolucao-${orderId}-${tentativa}`;
}

async function marcarReembolsado(orderId: string, refundId: string): Promise<void> {
  const { error } = await createServiceClient()
    .from("store_orders")
    .update({ status: "reembolsado", gateway_payload: { estorno: refundId, motivo: "arrependimento" }, updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("status", "pago");
  // O webhook do estorno chega depois e marca do mesmo jeito: o erro aqui fica no log.
  if (error) console.error("[shards/devolucao] marcar o pedido como reembolsado falhou:", error.message);
}

export async function devolverPacote(userId: string, orderId: string): Promise<DevolucaoResult> {
  const db = createServiceClient();
  const { data, error } = await db.rpc("shards_devolver_pacote", { p_user_id: userId, p_order_id: orderId });
  if (error) throw new Error(`segurar os Shards da devolução falhou: ${error.message}`);
  const seguro = seguroSchema.safeParse(data);
  if (!seguro.success) throw new Error("resposta da devolução fora do formato");
  if (!seguro.data.ok) return { ok: false, motivo: seguro.data.motivo };
  const { tentativa, mp_payment_id: paymentId, valor_cents: valorCents, shards } = seguro.data;
  const estorno = await estornarPagamento(paymentId, chaveDoEstorno(orderId, tentativa));
  if (estorno.ok) {
    await marcarReembolsado(orderId, estorno.refundId);
    return { ok: true, valorCents, shards };
  }
  if (estorno.erro === "recusado") {
    const { error: undoError } = await db.rpc("shards_desfazer_devolucao", { p_order_id: orderId, p_tentativa: tentativa });
    if (undoError) throw new Error(`devolver os Shards da devolução recusada falhou: ${undoError.message}`);
  }
  return { ok: false, motivo: estorno.erro };
}
