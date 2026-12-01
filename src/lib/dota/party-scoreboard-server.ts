// Leitura do placar de uma partida com a galera para a página /partida/historico/[id]: o JSON do OpenDota
// que o cron guardou (party_match_raw, leitura pública) e quem jogou com conta no site. A visita nunca
// chama o OpenDota. Sem o JSON ainda, a partida registrada aparece como "chegando" em vez de 404.

import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getIdentityMap } from "@/lib/queries/identities";
import { xpProgress } from "@/lib/levels";
import { ppaAccountSearchOrder } from "@/lib/loja/ppa-accounts";
import { ownerProfileId } from "@/lib/loja/owner-profile";
import { OWNER } from "@/lib/loja/owner";
import { completeMatch } from "./party-match-cache";
import { buildPartyScoreboard, matchAccounts, ppaAccountIn, type PartyScoreboard } from "./party-scoreboard";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

const STEAM_BASE = BigInt("76561197960265728");

export type PartyScoreboardResult =
  | { kind: "placar"; scoreboard: PartyScoreboard }
  | { kind: "aguardando"; dotaMatchId: string };

/** Partida registrada no painel da fila (a tabela só abre para o servidor; daqui sai só um sim ou não). */
async function isRegisteredPartyMatch(dotaMatchId: number): Promise<boolean> {
  const { data } = await createServiceClient()
    .from("party_participacoes")
    .select("id")
    .eq("dota_match_id", dotaMatchId)
    .eq("is_test", false)
    .limit(1);
  return (data ?? []).length > 0;
}

/** Quem tem a Steam vinculada no site, o PPA (pela conta em que jogou) e o nome, a foto e o nível de cada um. */
async function scoreboardFor(match: Record<string, unknown>, supabase: ServerClient): Promise<PartyScoreboard> {
  const steamIds = matchAccounts(match).map((a) => (STEAM_BASE + BigInt(a)).toString());
  const [{ data: links }, order, ownerId] = await Promise.all([
    supabase.from("steam_links").select("user_id, steam_id_64").in("steam_id_64", steamIds),
    ppaAccountSearchOrder(),
    ownerProfileId(),
  ]);
  const userByAccount = new Map((links ?? []).map((l) => [Number(BigInt(l.steam_id_64) - STEAM_BASE), l.user_id]));
  const ppaAccount = ppaAccountIn(match, order);
  const owner =
    ppaAccount !== null && ownerId ? { accountId: ppaAccount, userId: ownerId, name: OWNER.short, avatarUrl: OWNER.avatar } : null;
  const userIds = [...new Set([...userByAccount.values(), ...(owner ? [owner.userId] : [])])];
  const [identities, levels] = await Promise.all([getIdentityMap(supabase, userIds), accountLevels(supabase, userIds)]);
  return buildPartyScoreboard(match, { userByAccount, identities, levels, owner });
}

async function accountLevels(supabase: ServerClient, userIds: string[]): Promise<Map<string, { level: number; pct: number }>> {
  if (userIds.length === 0) return new Map();
  const { data } = await supabase.from("user_levels").select("user_id, total_xp_earned").in("user_id", userIds);
  return new Map((data ?? []).map((l) => [l.user_id, xpProgress(l.total_xp_earned ?? 0)]));
}

/** A linha guardada da partida, lida uma vez por visita (o placar e a linha do tempo do admin usam a mesma). */
const readPartyRow = cache(async (dotaMatchId: number) => {
  const supabase = await createClient();
  const { data } = await supabase.from("party_match_raw").select("data").eq("dota_match_id", dotaMatchId).maybeSingle();
  return data;
});

/**
 * O placar montado; "aguardando" para a partida registrada que o OpenDota ainda não mandou; null quando o
 * ID não é de partida com a galera (a página responde 404).
 */
export const loadPartyScoreboard = cache(async (id: string): Promise<PartyScoreboardResult | null> => {
  if (!/^\d{6,15}$/.test(id)) return null;
  const dotaMatchId = Number(id);
  const row = await readPartyRow(dotaMatchId);
  const match = completeMatch(row?.data ?? null, dotaMatchId);
  if (match) return { kind: "placar", scoreboard: await scoreboardFor(match, await createClient()) };
  return row || (await isRegisteredPartyMatch(dotaMatchId)) ? { kind: "aguardando", dotaMatchId: id } : null;
});

/** O JSON completo da partida, para a linha do tempo; null sem ele. */
export async function loadPartyMatchJson(id: string): Promise<Record<string, unknown> | null> {
  if (!/^\d{6,15}$/.test(id)) return null;
  const row = await readPartyRow(Number(id));
  return completeMatch(row?.data ?? null, Number(id));
}
