// As vagas da party numa partida: cada herói com quem jogou com ele, para a lista da /partidas. O
// resumo do cron traz os heróis e as contas da Steam na mesma ordem (o do PPA primeiro); a lista de
// partidas traz quem jogou com a conta vinculada no site. Regra pura, testada sem banco.

import type { PartyMatchSummary } from "./party-match";

export type SlotSummary = Pick<PartyMatchSummary, "ppaHeroId" | "partyHeroIds" | "partyAccounts">;

/** Quem jogou, como a lista de partidas traz: a conta da Steam (32 bits) vinculada no site, ou null. */
export interface SlotPlayer {
  userId: string;
  owner: boolean;
  account: number | null;
}

export interface PartySlot<P extends SlotPlayer> {
  /** null na vaga de quem jogou sem herói achado (outra conta da Steam, ou partida sem resumo). */
  heroId: number | null;
  /** null no herói de quem não tem conta no site (anônimo ou Steam sem vínculo). */
  player: P | null;
}

/**
 * Cada herói com quem jogou, pela conta da Steam; quem jogou sem herói achado vem no fim, na ordem da
 * lista. O PPA joga com outras contas: quando o herói dele abre a lista, a primeira vaga é dele.
 */
export function partySlots<P extends SlotPlayer>(summary: SlotSummary | undefined, players: readonly P[]): PartySlot<P>[] {
  const heroes = summary?.partyHeroIds ?? [];
  const accounts = summary?.partyAccounts ?? [];
  const owner = players.find((p) => p.owner);
  const ownerFirst = owner !== undefined && summary?.ppaHeroId != null && heroes[0] === summary.ppaHeroId;
  const used = new Set<string>();
  const take = (player: P | undefined): P | null => {
    if (!player || used.has(player.userId)) return null;
    used.add(player.userId);
    return player;
  };
  const slots = heroes.map((heroId, i): PartySlot<P> => {
    if (i === 0 && ownerFirst) return { heroId, player: take(owner) };
    const account = accounts[i] ?? null;
    return { heroId, player: account === null ? null : take(players.find((p) => p.account === account)) };
  });
  const rest = players.filter((p) => !used.has(p.userId)).map((p): PartySlot<P> => ({ heroId: null, player: p }));
  return [...slots, ...rest];
}
