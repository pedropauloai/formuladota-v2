import { describe, expect, it } from "vitest";
import { STATEMENT_LIMIT, buildStatement, type StatementRows } from "./statement";

const empty: StatementRows = { orders: [], bookings: [], plays: [], changes: [] };

const order = (id: string, over: Partial<StatementRows["orders"][number]> = {}) => ({
  id,
  quantity: 10,
  amount_cents: 12000,
  paid_amount_cents: 12000,
  paid_at: "2026-11-29T23:00:00.000Z",
  created_at: "2026-11-29T22:59:00.000Z",
  variant_label: "Partida",
  payment_method: "pix",
  details: null,
  ...over,
});

const booking = (id: string, over: Partial<StatementRows["bookings"][number]> = {}) => ({
  id,
  order_id: null,
  source: "pedido",
  modo: "partidas",
  queue_state: "aguardando",
  queue_exit: null,
  created_at: "2026-11-29T23:00:00.000Z",
  finished_at: null,
  ...over,
});

describe("buildStatement", () => {
  it("lista compra, mudança do PPA e partidas jogadas, da mais nova para a mais antiga", () => {
    const rows: StatementRows = {
      ...empty,
      orders: [order("o1")],
      bookings: [booking("b1", { order_id: "o1" })],
      plays: [
        { booking_id: "b1", played_at: "2026-11-30T22:00:00.000Z", dota_match_id: 8881277429 },
        { booking_id: "b1", played_at: "2026-11-30T23:00:00.000Z", dota_match_id: null },
      ],
      changes: [{ booking_id: "b1", motivo: "ajuste", saldo_antes: 8, saldo_depois: 5, created_at: "2026-11-30T23:30:00.000Z" }],
    };
    expect(buildStatement(rows)).toEqual([
      { kind: "ajuste", at: "2026-11-30T23:30:00.000Z", before: 8, after: 5 },
      { kind: "jogou", at: "2026-11-30T23:00:00.000Z", matchId: null },
      { kind: "jogou", at: "2026-11-30T22:00:00.000Z", matchId: "8881277429" },
      { kind: "compra", at: "2026-11-29T23:00:00.000Z", quantity: 10, cents: 12000, diaria: false },
    ]);
  });

  it("a cortesia com histórico leva a quantidade; a de antes do histórico, não", () => {
    const rows: StatementRows = {
      ...empty,
      bookings: [booking("c1", { source: "cortesia", created_at: "2026-11-19T20:00:00.000Z" }), booking("c2", { source: "cortesia" })],
      changes: [{ booking_id: "c2", motivo: "cortesia", saldo_antes: 1, saldo_depois: 4, created_at: "2026-11-30T20:00:00.000Z" }],
    };
    expect(buildStatement(rows)).toEqual([
      { kind: "cortesia", at: "2026-11-30T20:00:00.000Z", matches: 3 },
      { kind: "cortesia", at: "2026-11-19T20:00:00.000Z", matches: null },
    ]);
  });

  it("a partida trocada por Shards entra na data da troca", () => {
    const rows: StatementRows = {
      ...empty,
      bookings: [booking("s1", { source: "shards", created_at: "2026-12-02T15:00:00.000Z" }), booking("s2", { source: "shards", created_at: "2026-12-02T16:00:00.000Z" })],
    };
    expect(buildStatement(rows)).toEqual([
      { kind: "shards", at: "2026-12-02T16:00:00.000Z" },
      { kind: "shards", at: "2026-12-02T15:00:00.000Z" },
    ]);
  });

  it("o reembolso entra na data em que a compra saiu da fila, com a data da compra", () => {
    const rows: StatementRows = {
      ...empty,
      orders: [order("o1", { quantity: 2, paid_amount_cents: 3000 })],
      bookings: [booking("b1", { order_id: "o1", queue_state: "removido", queue_exit: "cancelado", finished_at: "2026-12-01T12:00:00.000Z" })],
    };
    expect(buildStatement(rows)[0]).toEqual({ kind: "reembolso", at: "2026-12-01T12:00:00.000Z", boughtAt: "2026-11-29T23:00:00.000Z" });
  });

  it("a vaga do dia antiga aparece como tal, e a partida dela não gastava saldo", () => {
    const rows: StatementRows = {
      ...empty,
      orders: [order("o1", { quantity: 1, amount_cents: 2500, paid_amount_cents: null, variant_label: "1 dia" })],
      bookings: [booking("b1", { order_id: "o1" }), booking("d1", { modo: "dia" })],
      plays: [{ booking_id: "d1", played_at: "2026-11-25T22:00:00.000Z", dota_match_id: 1 }, { booking_id: null, played_at: "2026-11-25T23:00:00.000Z", dota_match_id: 2 }],
    };
    expect(buildStatement(rows)).toEqual([{ kind: "compra", at: "2026-11-29T23:00:00.000Z", quantity: 1, cents: 2500, diaria: true }]);
  });

  it("o Pix fora da loja entra como tal, com a origem que o PPA registrou", () => {
    const rows: StatementRows = {
      ...empty,
      orders: [
        order("o1", { quantity: 3, amount_cents: 5250, paid_amount_cents: 5250, variant_label: "3 partidas", payment_method: "pix_fora", details: { origem: "livepix", registrado_por: "a1" }, paid_at: "2026-11-30T23:00:00.000Z" }),
        order("o2", { quantity: 1, amount_cents: 1500, paid_amount_cents: 1500, variant_label: "1 partida", payment_method: "pix_fora", details: {}, paid_at: "2026-11-28T20:00:00.000Z" }),
      ],
      bookings: [booking("b1", { order_id: "o1" }), booking("b2", { order_id: "o2" })],
    };
    expect(buildStatement(rows)).toEqual([
      { kind: "pix_fora", at: "2026-11-30T23:00:00.000Z", quantity: 3, cents: 5250, origem: "livepix" },
      { kind: "pix_fora", at: "2026-11-28T20:00:00.000Z", quantity: 1, cents: 1500, origem: null },
    ]);
  });

  it("guarda só as linhas mais recentes", () => {
    const plays = Array.from({ length: STATEMENT_LIMIT + 5 }, (_, i) => ({ booking_id: "b1", played_at: new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString(), dota_match_id: i }));
    const list = buildStatement({ ...empty, bookings: [booking("b1")], plays });
    expect(list).toHaveLength(STATEMENT_LIMIT);
    expect(list[0]).toMatchObject({ kind: "jogou", matchId: String(STATEMENT_LIMIT + 4) });
  });

  it("sem nada, extrato vazio", () => {
    expect(buildStatement(empty)).toEqual([]);
  });
});
