// Extrato do saldo de partidas (decisão 30 de docs/loja/fila-da-party.md): o que mexeu no saldo de uma
// pessoa, do mais novo para o mais antigo. Cada linha é um fato gravado no banco (compra, Pix fora da loja,
// reembolso, cortesia, troca de Shards, mudança do PPA, partida jogada). Não há coluna de soma: o histórico de antes do
// extrato (cortesia antiga, vaga do dia que virou 2 partidas) não fecha a conta, e o saldo que vale é o da
// fila. Sem banco aqui: quem lê é statement-server.ts, e a frase de cada linha sai de statement-text.ts.

import { PIX_FORA, pixForaInfo, type PixForaOrigem } from "@/lib/loja/pix-fora";

export type StatementEvent =
  | { kind: "compra"; at: string; quantity: number; cents: number; diaria: boolean }
  | { kind: "pix_fora"; at: string; quantity: number; cents: number; origem: PixForaOrigem | null }
  | { kind: "reembolso"; at: string; boughtAt: string | null }
  | { kind: "cortesia"; at: string; matches: number | null }
  | { kind: "shards"; at: string }
  | { kind: "ajuste"; at: string; before: number; after: number }
  | { kind: "jogou"; at: string; matchId: string | null };

export interface StatementOrderRow {
  id: string;
  quantity: number;
  amount_cents: number;
  paid_amount_cents: number | null;
  paid_at: string | null;
  created_at: string;
  variant_label: string | null;
  payment_method: string;
  /** No Pix fora da loja, guarda a origem (migration 210). */
  details: unknown;
}

export interface StatementBookingRow {
  id: string;
  order_id: string | null;
  source: string;
  modo: string;
  queue_state: string | null;
  queue_exit: string | null;
  created_at: string;
  finished_at: string | null;
}

export interface StatementPlayRow {
  booking_id: string | null;
  played_at: string;
  dota_match_id: number | null;
}

export interface StatementChangeRow {
  booking_id: string;
  motivo: string;
  saldo_antes: number;
  saldo_depois: number;
  created_at: string;
}

export interface StatementRows {
  orders: readonly StatementOrderRow[];
  bookings: readonly StatementBookingRow[];
  plays: readonly StatementPlayRow[];
  changes: readonly StatementChangeRow[];
}

/** No máximo tantas linhas, as mais recentes. */
export const STATEMENT_LIMIT = 60;

/** A vaga do dia antiga (migration 194), que virou 2 partidas na 203. */
const isDayPass = (label: string | null): boolean => /\bdia\b/i.test(label ?? "");

function purchases(orders: readonly StatementOrderRow[]): StatementEvent[] {
  return orders.map((o): StatementEvent => {
    const paid = { at: o.paid_at ?? o.created_at, quantity: o.quantity, cents: o.paid_amount_cents ?? o.amount_cents };
    // O Pix que o PPA registrou na mesa aparece com a origem, e não como compra pela página.
    if (o.payment_method === PIX_FORA) return { kind: "pix_fora", ...paid, origem: pixForaInfo(o.details).origem };
    return { kind: "compra", ...paid, diaria: isDayPass(o.variant_label) };
  });
}

/** Compra que saiu da fila por cancelamento ou reembolso do pedido. */
function refunds(rows: StatementRows): StatementEvent[] {
  const paidAt = new Map(rows.orders.map((o) => [o.id, o.paid_at ?? o.created_at]));
  return rows.bookings
    .filter((b) => b.queue_state === "removido" && b.queue_exit === "cancelado" && b.finished_at)
    .map((b) => ({ kind: "reembolso", at: b.finished_at as string, boughtAt: b.order_id ? (paidAt.get(b.order_id) ?? null) : null }));
}

/** Cortesias com a quantidade (no histórico desde a migration 206) e as de antes, sem a quantidade. */
function courtesies(rows: StatementRows): StatementEvent[] {
  const recorded = rows.changes.filter((c) => c.motivo === "cortesia");
  const withHistory = new Set(recorded.map((c) => c.booking_id));
  const old = rows.bookings.filter((b) => b.source === "cortesia" && !withHistory.has(b.id));
  return [
    ...recorded.map((c): StatementEvent => ({ kind: "cortesia", at: c.created_at, matches: c.saldo_depois - c.saldo_antes })),
    ...old.map((b): StatementEvent => ({ kind: "cortesia", at: b.created_at, matches: null })),
  ];
}

/** Partidas trocadas por Shards na /planos (migration 224): cada troca é uma reserva de 1 partida. */
function shardsTrades(rows: StatementRows): StatementEvent[] {
  return rows.bookings.filter((b) => b.source === "shards").map((b): StatementEvent => ({ kind: "shards", at: b.created_at }));
}

/** Partidas que gastaram saldo: as da compra por partida (a vaga do dia e o Battlepass antigos não gastavam). */
function plays(rows: StatementRows): StatementEvent[] {
  const perMatch = new Set(rows.bookings.filter((b) => b.modo === "partidas").map((b) => b.id));
  return rows.plays
    .filter((p) => p.booking_id !== null && perMatch.has(p.booking_id))
    .map((p) => ({ kind: "jogou", at: p.played_at, matchId: p.dota_match_id === null ? null : String(p.dota_match_id) }));
}

export function buildStatement(rows: StatementRows): StatementEvent[] {
  const changes = rows.changes
    .filter((c) => c.motivo === "ajuste")
    .map((c): StatementEvent => ({ kind: "ajuste", at: c.created_at, before: c.saldo_antes, after: c.saldo_depois }));
  const all = [...purchases(rows.orders), ...refunds(rows), ...courtesies(rows), ...shardsTrades(rows), ...changes, ...plays(rows)];
  return all
    .map((event, i) => ({ event, i }))
    .sort((a, b) => Date.parse(b.event.at) - Date.parse(a.event.at) || a.i - b.i)
    .slice(0, STATEMENT_LIMIT)
    .map(({ event }) => event);
}
