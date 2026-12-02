// Aviso ao PPA no canal de vendas do Discord quando alguém pede a análise na live (o mesmo canal e a mesma marcação do
// aviso de venda; o pedido de teste vai para o canal de teste, sem marcar ninguém). Falha de aviso nunca derruba o
// pedido: loga e segue, e o pedido aparece na fila do admin do mesmo jeito.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { publicEnv } from "@/lib/env";
import { getIdentityMap } from "@/lib/queries/identities";
import { getHeroById } from "@/lib/queries/heroes";
import { mentionParts, salesChannel } from "@/lib/loja/sales-channel";
import { textoDoPedido } from "./live-aviso-texto";

const TIMEOUT_MS = 8000;

export async function avisarPedidoNaLive(pedidoId: string): Promise<void> {
  try {
    const db = createServiceClient();
    const { data: p } = await db
      .from("analise_live_pedidos")
      .select("user_id, dota_match_id, heroi_id, vitoria, nota, is_test")
      .eq("id", pedidoId)
      .maybeSingle();
    if (!p) return;
    const channel = salesChannel(p.is_test);
    if (!channel) return;
    const nome = (await getIdentityMap(db, [p.user_id])).get(p.user_id)?.name || "Jogador";
    const heroi = p.heroi_id === null ? null : (getHeroById(p.heroi_id)?.name_pt ?? null);
    const texto = textoDoPedido({ nome, dotaMatchId: Number(p.dota_match_id), heroi, vitoria: p.vitoria, nota: p.nota });
    const { prefix, users } = mentionParts(channel);
    const fila = `${publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/admin/loja/analises`;
    const response = await fetch(`${channel.url}?wait=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `${prefix}${p.is_test ? "[TESTE] " : ""}Análise na live: ${texto}\n${fila}`.slice(0, 2000),
        allowed_mentions: { parse: [], users },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) console.error("[analise-live/aviso] Discord recusou: HTTP", response.status);
  } catch (err) {
    console.error("[analise-live/aviso] Discord falhou:", err instanceof Error ? err.message : err);
  }
}
