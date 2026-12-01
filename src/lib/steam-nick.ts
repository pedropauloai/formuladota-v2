// Ao ligar a Steam, quem nunca escolheu o nick passa a usar o nome da Steam (pedido do PPA de 01/12/2026). A
// conta nasce pelo Discord, com o @ de lá; o nome do jogo é o que a party e a live reconhecem. Quem já
// escolheu o nick (official_nick_set) fica com o dele. Regra do nome: nickDaSteam, em lib/identity.

import "server-only";
import { nickDaSteam } from "@/lib/identity";
import { createServiceClient } from "@/lib/supabase/service";

export async function nickDaSteamAoLigar(userId: string, persona: string | null): Promise<void> {
  const nick = nickDaSteam(persona);
  if (!nick) return;
  const { error } = await createServiceClient().from("profiles").update({ username: nick }).eq("id", userId).eq("official_nick_set", false);
  if (error) console.error("[steam] o nick da Steam não gravou:", error.message);
}
