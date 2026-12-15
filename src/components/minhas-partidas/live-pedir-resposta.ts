import type { RespostaPedido } from "@/app/minhas-partidas/live-actions";

// Sem resposta, não sabemos se a confirmação chegou antes da conexão cair.
export async function confirmarPedidoNaLive(
  enviar: () => Promise<RespostaPedido>,
): Promise<RespostaPedido | { ok: false; motivo: "sem_confirmacao" }> {
  try {
    return await enviar();
  } catch {
    return { ok: false, motivo: "sem_confirmacao" };
  }
}
