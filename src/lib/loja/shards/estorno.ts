// Estorno de um pagamento no Mercado Pago (POST /v1/payments/{id}/refunds, sem valor = devolve tudo), com a chave
// de idempotência da tentativa: repetir a mesma chave nunca devolve duas vezes. A conta precisa de saldo
// disponível para o estorno; sem ele, o Mercado Pago recusa (documentação "Reembolsos e cancelamentos").

import "server-only";
import { requireServerEnv } from "@/lib/env";

const TIMEOUT_MS = 15_000;

/**
 * recusado: o Mercado Pago respondeu que não estorna (4xx): os Shards voltam e a pessoa tenta depois.
 * sem_resposta: rede, tempo esgotado ou erro do lado dele (5xx): o estorno pode ter saído, então os Shards ficam
 * segurados e o próximo toque repete com a mesma chave.
 */
export type EstornoResult = { ok: true; refundId: string } | { ok: false; erro: "recusado" | "sem_resposta"; status?: number };

export async function estornarPagamento(paymentId: string, chave: string): Promise<EstornoResult> {
  let response: Response;
  try {
    response = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}/refunds`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requireServerEnv("MP_ACCESS_TOKEN")}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": chave,
      },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    console.error("[shards/estorno] falha de rede:", err instanceof Error ? err.message : err);
    return { ok: false, erro: "sem_resposta" };
  }
  const json = (await response.json().catch(() => null)) as { id?: number | string; status?: string } | null;
  if (response.ok && json?.id !== undefined) return { ok: true, refundId: String(json.id) };
  console.error("[shards/estorno] o Mercado Pago não estornou: HTTP", response.status);
  return { ok: false, erro: response.status >= 400 && response.status < 500 ? "recusado" : "sem_resposta", status: response.status };
}
