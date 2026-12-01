// A prévia de comprador do admin na /fila (pedido do PPA de 01/12/2026: ver onde quem comprou vê o saldo, a vez e
// o extrato). A vez e o extrato são de exemplo, um pacote de 10 com partidas reais de 30/11; a fila em volta é a
// de verdade. Sem banco.

import type { MyQueue, MyQueueEntry } from "./model";
import type { StatementEvent } from "./statement";

export type BuyerPreview = "fila" | "party";

export function parseBuyerPreview(value: unknown): BuyerPreview | null {
  return value === "fila" || value === "party" ? value : null;
}

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
/** Partidas de verdade da party de 30/11, para o link de cada uma abrir. */
const MATCHES = ["9112625071", "9112644603", "9112676726"];

export function previewMine(scene: BuyerPreview, now: Date): MyQueue {
  const base: Omit<MyQueueEntry, "state" | "position" | "matchesUntilTurn" | "played" | "calledAt"> = {
    id: "previa-comprador",
    matches: 10,
    noShows: 0,
    exit: null,
    source: "pedido",
  };
  const entry: MyQueueEntry =
    scene === "party"
      ? { ...base, state: "na_party", position: null, matchesUntilTurn: null, played: 3, calledAt: new Date(now.getTime() - 4 * MIN).toISOString() }
      : { ...base, state: "aguardando", position: 3, matchesUntilTurn: 2, played: 2, calledAt: null };
  return { entries: [entry], pending: null };
}

export function previewStatement(scene: BuyerPreview, now: Date): StatementEvent[] {
  const at = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const played = scene === "party" ? 3 : 2;
  // Do mais novo para o mais antigo: as partidas jogadas e, no fim, a compra do pacote.
  const matches: StatementEvent[] = MATCHES.slice(0, played)
    .reverse()
    .map((matchId, i) => ({ kind: "jogou", at: at(DAY + i * 70 * MIN), matchId }));
  return [...matches, { kind: "compra", at: at(3 * DAY), quantity: 10, cents: 12000, diaria: false }];
}
