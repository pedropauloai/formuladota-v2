// O histórico do perfil: as partidas de lobby (match_players) e as partidas com a galera de quem é dono do
// perfil, numa lista só, pela data. Regra pura: o servidor junta com isto e o teste confere.

import type { PartyMatchSummary } from "./party-match";

/** As estatísticas de um jogador numa partida com a galera, tiradas do placar guardado (party_match_raw). */
export interface PlayerMatchStats {
  matchId: number;
  heroId: number;
  kills: number;
  deaths: number;
  assists: number;
  goldPerMin: number;
  lastHits: number;
  denies: number;
  netWorth: number;
  /** Os 6 itens do inventário, com 0 no espaço vazio. */
  items: number[];
  neutral: number;
  /** Jogou pelos Iluminados. */
  radiant: boolean;
  /** null quando o OpenDota não diz quem venceu. */
  radiantWin: boolean | null;
  /** Início, em segundos desde 1970; null sem a data. */
  startTime: number | null;
}

export interface PartyHistoryRow {
  matchId: number;
  at: Date;
  /** null quando não dá para saber o resultado. */
  won: boolean | null;
  /** null quando a conta de quem jogou não aparece na partida (jogou com outra conta da Steam). */
  stats: PlayerMatchStats | null;
}

interface AccountInput {
  userId: string;
  ownerId: string | null;
  /** A conta da Steam (32 bits) vinculada no site; null sem vínculo. */
  linkedAccount: number | null;
  summary: PartyMatchSummary | undefined;
}

/** A conta a procurar no placar. O PPA joga com contas emprestadas: o resumo diz qual jogou o herói dele. */
export function accountForMatch({ userId, ownerId, linkedAccount, summary }: AccountInput): number | null {
  const ownerFirst = summary?.ppaHeroId != null && summary.partyHeroIds?.[0] === summary.ppaHeroId;
  if (userId === ownerId && ownerFirst) {
    const account = summary?.partyAccounts?.[0] ?? null;
    if (account !== null) return account;
  }
  return linkedAccount;
}

/** Cada partida com a galera do jogador, com o resultado e a data mais certos que houver. */
export function partyHistoryRows(
  matches: readonly { matchId: number; playedAt: string }[],
  stats: ReadonlyMap<number, PlayerMatchStats>,
  summaries: ReadonlyMap<number, PartyMatchSummary>,
): PartyHistoryRow[] {
  return matches.map(({ matchId, playedAt }) => {
    const own = stats.get(matchId) ?? null;
    const summary = summaries.get(matchId);
    const start = own?.startTime ?? summary?.startTime ?? null;
    const won = own ? (own.radiantWin === null ? null : own.radiantWin === own.radiant) : (summary?.won ?? null);
    return { matchId, at: start ? new Date(start * 1000) : new Date(playedAt), won, stats: own };
  });
}

/** Lobby e galera numa lista só, a mais nova primeiro. */
export function mergeHistory<A extends { at: Date }, B extends { at: Date }>(lobby: readonly A[], party: readonly B[], limit: number): (A | B)[] {
  return [...lobby, ...party].sort((x, y) => y.at.getTime() - x.at.getTime()).slice(0, limit);
}
