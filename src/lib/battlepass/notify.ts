// Aviso do Battlepass ao Pedro no canal de vendas do Discord (o mesmo da loja). Falha de aviso
// nunca derruba pagamento: loga e segue.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { publicEnv } from "@/lib/env";
import { getIdentityMap } from "@/lib/queries/identities";
import { mentionParts, salesChannel } from "@/lib/loja/sales-channel";
import { eventText, type BattlepassEvent } from "./notify-text";

export type { BattlepassEvent } from "./notify-text";

const TIMEOUT_MS = 8000;

async function nameOf(userId: string): Promise<string> {
  try {
    const identities = await getIdentityMap(createServiceClient(), [userId]);
    return identities.get(userId)?.name || "Jogador";
  } catch {
    return "Jogador";
  }
}

export async function notifyBattlepass(event: BattlepassEvent): Promise<void> {
  const channel = salesChannel(event.isTest);
  if (!channel) return;
  const { prefix: mention, users } = mentionParts(channel);
  const adminUrl = `${publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/admin/battlepass`;
  const text = eventText(event, await nameOf(event.userId));
  try {
    const response = await fetch(`${channel.url}?wait=true`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `${mention}${event.isTest ? "[TESTE] " : ""}Battlepass: ${text}\n${adminUrl}`.slice(0, 2000),
        allowed_mentions: { parse: [], users },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) console.error("[battlepass/aviso] Discord recusou: HTTP", response.status);
  } catch (err) {
    console.error("[battlepass/aviso] Discord falhou:", err);
  }
}
