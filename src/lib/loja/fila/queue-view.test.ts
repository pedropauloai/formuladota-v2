import { describe, expect, it } from "vitest";
import type { MyPendingOrder, MyQueueEntry, PublicQueue, QueueSnapshot } from "./model";
import { loadQueueView, type QueueReaders } from "./queue-view";

const PIX: MyPendingOrder = {
  id: "pedido-1",
  method: "pix",
  quantity: 2,
  amountCents: 3000,
  email: null,
  pix: { copiaECola: "000201", qrDataUrl: null, expiresAt: null },
};
const QUEUED: MyQueueEntry = {
  id: "reserva-1",
  state: "aguardando",
  position: 1,
  matchesUntilTurn: 0,
  matches: 2,
  played: 0,
  noShows: 0,
  calledAt: null,
  exit: null,
};
const SNAPSHOT: QueueSnapshot = { live: null, entries: [] };
const QUEUE: PublicQueue = { live: null, offer: null, party: [], queue: [], updatedAt: "2026-12-01T12:00:00.000Z" };

/** Leituras falsas do banco; `paidDuringRead` faz o webhook pagar o pedido enquanto a página lê a vez. */
function readers(options: { paidDuringRead: boolean; calls?: string[] }): QueueReaders {
  let paid = false;
  const log = (call: string) => options.calls?.push(call);
  return {
    pendingOrder: async () => {
      log("pendente");
      return paid ? null : PIX;
    },
    // A conciliação não acha nada: a consulta ao Mercado Pago está dentro dos 3 s ou o Pix segue aberto.
    reconcile: async (orderId) => {
      log(`conciliar ${orderId}`);
      return "nada";
    },
    snapshot: async () => SNAPSHOT,
    publicQueue: async () => QUEUE,
    myEntries: async () => {
      log("vez");
      if (!options.paidDuringRead) return [];
      paid = true;
      return [QUEUED];
    },
  };
}

describe("loadQueueView", () => {
  it("o pagamento que chega no meio da leitura não deixa a posição e o Pix na tela juntos", async () => {
    const view = await loadQueueView("usuario-1", readers({ paidDuringRead: true }));
    expect(view.mine?.entries).toEqual([QUEUED]);
    expect(view.mine?.pending).toBeNull();
  });

  it("com o Pix ainda aberto, a página continua mostrando o Pix", async () => {
    const view = await loadQueueView("usuario-1", readers({ paidDuringRead: false }));
    expect(view.mine).toEqual({ entries: [], pending: PIX });
  });

  it("concilia o pedido pendente antes de ler a vez", async () => {
    const calls: string[] = [];
    await loadQueueView("usuario-1", readers({ paidDuringRead: false, calls }));
    expect(calls.indexOf("conciliar pedido-1")).toBeGreaterThanOrEqual(0);
    expect(calls.indexOf("conciliar pedido-1")).toBeLessThan(calls.indexOf("vez"));
  });

  it("sem login, só a fila pública, sem ler pedido nem vez", async () => {
    const calls: string[] = [];
    const view = await loadQueueView(null, readers({ paidDuringRead: false, calls }));
    expect(view).toEqual({ queue: QUEUE, mine: null });
    expect(calls).toEqual([]);
  });
});
