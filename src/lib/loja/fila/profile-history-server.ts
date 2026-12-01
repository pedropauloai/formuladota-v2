// As partidas com a galera de quem é dono do perfil, para o histórico: as que o PPA registrou na fila
// (party_participacoes, guardadas para sempre; o PPA está em todas) e as recentes em que o site o reconheceu
// no grupo pela Steam vinculada (o resumo do cron). As estatísticas de cada uma saem do placar guardado
// (party_jogador_nas_partidas, migration 215), só a linha dele. Service role: a tabela da fila só abre para o
// próprio jogador e o admin; daqui sai só o que o placar já mostra em público.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { getOwnerProof } from "@/lib/loja/owner-proof";
import { ownerProfileId } from "@/lib/loja/owner-profile";
import type { PartyMatchSummary } from "./party-match";
import { accountForMatch, partyHistoryRows, type PartyHistoryRow, type PlayerMatchStats } from "./profile-history";

const STEAM_BASE = BigInt("76561197960265728");

interface StatsRow {
  dota_match_id: number;
  hero_id: number | null;
  kills: number;
  deaths: number;
  assists: number;
  gold_per_min: number;
  last_hits: number;
  denies: number;
  net_worth: number;
  itens: number[] | null;
  item_neutro: number;
  do_radiant: boolean;
  radiant_win: boolean | null;
  start_time: number | null;
}

/** As partidas registradas na fila: as do jogador, ou todas para o PPA, que joga todas. */
async function registeredMatches(userId: string, owner: boolean, limit: number): Promise<{ matchId: number; playedAt: string }[]> {
  let query = createServiceClient()
    .from("party_participacoes")
    .select("dota_match_id, played_at")
    .eq("is_test", false)
    .eq("kind", "jogou")
    .not("dota_match_id", "is", null)
    .order("played_at", { ascending: false })
    .limit(limit * 6);
  if (!owner) query = query.eq("user_id", userId);
  const { data, error } = await query;
  if (error) throw new Error(`ler as partidas do perfil falhou: ${error.message}`);
  const seen = new Map<number, string>();
  for (const row of (data ?? []) as { dota_match_id: number; played_at: string }[]) {
    if (!seen.has(row.dota_match_id)) seen.set(row.dota_match_id, row.played_at);
  }
  return [...seen].map(([matchId, playedAt]) => ({ matchId, playedAt }));
}

async function linkedAccount(userId: string): Promise<number | null> {
  const { data } = await createServiceClient().from("steam_links").select("steam_id_64").eq("user_id", userId).maybeSingle();
  return data?.steam_id_64 ? Number(BigInt(data.steam_id_64) - STEAM_BASE) : null;
}

const toStats = (r: StatsRow): PlayerMatchStats | null =>
  r.hero_id === null
    ? null
    : {
        matchId: Number(r.dota_match_id),
        heroId: r.hero_id,
        kills: r.kills,
        deaths: r.deaths,
        assists: r.assists,
        goldPerMin: r.gold_per_min,
        lastHits: r.last_hits,
        denies: r.denies,
        netWorth: r.net_worth,
        items: r.itens ?? [],
        neutral: r.item_neutro,
        radiant: r.do_radiant,
        radiantWin: r.radiant_win,
        startTime: r.start_time === null ? null : Number(r.start_time),
      };

/** As estatísticas de cada partida, pela conta que jogou cada uma. */
async function statsFor(pairs: { partida: number; conta: number }[]): Promise<Map<number, PlayerMatchStats>> {
  if (pairs.length === 0) return new Map();
  // A função é nova e os tipos gerados do banco não a conhecem; a chamada fica no cliente (rpc solto perde o this).
  const client = createServiceClient() as unknown as {
    rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: StatsRow[] | null; error: { message: string } | null }>;
  };
  const { data, error } = await client.rpc("party_jogador_nas_partidas", { p_pares: pairs });
  if (error) throw new Error(`ler as estatísticas do perfil falhou: ${error.message}`);
  const map = new Map<number, PlayerMatchStats>();
  for (const row of data ?? []) {
    const stats = toStats(row);
    if (stats) map.set(stats.matchId, stats);
  }
  return map;
}

export async function getProfilePartyHistory(userId: string, limit = 25): Promise<PartyHistoryRow[]> {
  const [ownerId, proof, account] = await Promise.all([ownerProfileId(), getOwnerProof(), linkedAccount(userId)]);
  const isOwner = ownerId === userId;
  const summaries = new Map<number, PartyMatchSummary>((proof?.partyMatches ?? []).map((s) => [s.matchId, s]));
  const registered = await registeredMatches(userId, isOwner, limit);
  // Reconhecido no grupo pela Steam vinculada, nas partidas recentes que o cron resumiu.
  const known = new Set(registered.map((m) => m.matchId));
  const recognized = account === null
    ? []
    : [...summaries.values()]
        .filter((s) => !known.has(s.matchId) && (s.partyAccounts?.includes(account) || s.teammates?.includes(account)))
        .map((s) => ({ matchId: s.matchId, playedAt: new Date(s.startTime * 1000).toISOString() }));
  const matches = [...registered, ...recognized].sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt)).slice(0, limit);
  const pairs = matches.flatMap(({ matchId }) => {
    const conta = accountForMatch({ userId, ownerId, linkedAccount: account, summary: summaries.get(matchId) });
    return conta === null ? [] : [{ partida: matchId, conta }];
  });
  return partyHistoryRows(matches, await statsFor(pairs), summaries);
}
