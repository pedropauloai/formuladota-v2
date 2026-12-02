import { describe, expect, it } from "vitest";
import { chargeAllowed, isBattlepassActive, nextPixPeriod, refundablePayments, refundWindow, resolveBattlepass, type PaymentLike, type SubscriptionLike } from "./state";
import { parseBattlepassReference, pixReference, subscriptionReference } from "./refs";

const now = new Date("2026-11-20T12:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000).toISOString();

const sub = (over: Partial<SubscriptionLike>): SubscriptionLike => ({
  id: "s1",
  status: "authorized",
  provider: "pix",
  tier: "battlepass",
  plano: "mensal",
  nextPaymentDate: days(10),
  ...over,
});

let seq = 0;
/** Pix de 30 dias pago em `paidAt`, com o período começando no pagamento. */
const paid = (paidAt: string, over: Partial<PaymentLike> = {}): PaymentLike => ({
  id: `pag-${String((seq += 1)).padStart(3, "0")}`,
  subscriptionId: "sub-pix",
  status: "pago",
  method: "pix",
  paidAt,
  periodEnd: new Date(Date.parse(paidAt) + 30 * 24 * 60 * 60 * 1000).toISOString(),
  refundRequestedAt: null,
  amountCents: 12000,
  paidAmountCents: 12000,
  ...over,
});

describe("Battlepass ativo", () => {
  it("vale até o fim do período no Pix", () => {
    expect(isBattlepassActive(sub({}), now)).toBe(true);
    expect(isBattlepassActive(sub({ nextPaymentDate: days(-1) }), now)).toBe(false);
  });

  it("dá 3 dias de folga ao cartão autorizado, e nenhuma ao cancelado", () => {
    expect(isBattlepassActive(sub({ provider: "mp", nextPaymentDate: days(-2) }), now)).toBe(true);
    expect(isBattlepassActive(sub({ provider: "mp", nextPaymentDate: days(-4) }), now)).toBe(false);
    expect(isBattlepassActive(sub({ provider: "mp", status: "cancelled", nextPaymentDate: days(-1) }), now)).toBe(false);
  });

  it("reembolso encerra na hora do cancelamento, mesmo com o relógio do servidor atrasado", () => {
    expect(isBattlepassActive(sub({ status: "cancelled", nextPaymentDate: days(0.0001), cancelledAt: days(0.0001) }), now)).toBe(false);
    expect(isBattlepassActive(sub({ status: "cancelled", provider: "mp", nextPaymentDate: days(10), cancelledAt: days(-1) }), now)).toBe(true);
  });

  it("não vale para outro tier, pausado ou pendente", () => {
    expect(isBattlepassActive(sub({ tier: "premium" }), now)).toBe(false);
    expect(isBattlepassActive(sub({ status: "paused" }), now)).toBe(false);
    expect(isBattlepassActive(sub({ status: "pending" }), now)).toBe(false);
    expect(isBattlepassActive(null, now)).toBe(false);
  });
});

describe("estado na página", () => {
  it("cartão autorizado renova; cancelado vale até o fim sem renovar", () => {
    expect(resolveBattlepass(sub({ provider: "mp" }), now)).toEqual({ state: "ativo", via: "cartao", until: days(10), renews: true, plano: "mensal" });
    expect(resolveBattlepass(sub({ provider: "mp", status: "cancelled" }), now)).toEqual({ state: "ativo", via: "cartao", until: days(10), renews: false, plano: "mensal" });
  });

  it("Pix nunca renova sozinho", () => {
    expect(resolveBattlepass(sub({}), now)).toEqual({ state: "ativo", via: "pix", until: days(10), renews: false, plano: "mensal" });
  });

  it("cartão começado e sem cobrança aprovada espera", () => {
    expect(resolveBattlepass(sub({ provider: "mp", status: "pending", nextPaymentDate: null }), now).state).toBe("aguardando_cartao");
    expect(resolveBattlepass(sub({ provider: "mp", status: "authorized", nextPaymentDate: null }), now).state).toBe("aguardando_cartao");
  });

  it("o plano anual aparece no estado, ativo e na espera do cartão", () => {
    expect(resolveBattlepass(sub({ provider: "mp", plano: "anual", nextPaymentDate: days(300) }), now)).toEqual({ state: "ativo", via: "cartao", until: days(300), renews: true, plano: "anual" });
    expect(resolveBattlepass(sub({ provider: "mp", plano: "anual", status: "pending", nextPaymentDate: null }), now)).toEqual({ state: "aguardando_cartao", subscriptionId: "s1", plano: "anual" });
  });

  it("período vencido aparece como encerrado; sem assinatura, nenhum", () => {
    expect(resolveBattlepass(sub({ nextPaymentDate: days(-3) }), now)).toEqual({ state: "encerrado", until: days(-3) });
    expect(resolveBattlepass(null, now)).toEqual({ state: "nenhum" });
    expect(resolveBattlepass(sub({ status: "pending", nextPaymentDate: null }), now)).toEqual({ state: "nenhum" });
  });
});

describe("garantia de 7 dias, a cada nova assinatura", () => {
  it("primeira assinatura: devolve tudo o que foi pago no prazo, contado do primeiro pagamento", () => {
    const window = refundWindow([paid(days(-2)), paid(days(-1), { periodEnd: days(58) })], now);
    expect(window?.totalCents).toBe(24000);
    expect(window?.deadline).toBe(days(5));
  });

  it("acaba 7 dias depois do pagamento que começou a assinatura", () => {
    expect(refundWindow([paid(days(-8))], now)).toBeNull();
  });

  it("a renovação do cartão não abre garantia nova", () => {
    const first = paid(days(-31), { method: "cartao", subscriptionId: "sub-cartao" });
    const renewal = paid(days(-1), { method: "cartao", subscriptionId: "sub-cartao" });
    expect(refundWindow([first, renewal], now)).toBeNull();
  });

  it("o Pix pago com o Battlepass ainda valendo não abre garantia nova", () => {
    expect(refundWindow([paid(days(-20)), paid(days(-1), { periodEnd: days(40) })], now)).toBeNull();
  });

  it("a volta depois de vencer abre garantia nova, só do que foi pago nela", () => {
    const window = refundWindow([paid(days(-60)), paid(days(-2), { amountCents: 8990, paidAmountCents: 8990 })], now);
    expect(window).toEqual({ deadline: days(5), totalCents: 8990 });
  });

  it("a volta depois do reembolso abre garantia nova", () => {
    const refunded = paid(days(-10), { status: "reembolso_pedido", refundRequestedAt: days(-9) });
    expect(refundWindow([refunded, paid(days(-1))], now)).toEqual({ deadline: days(6), totalCents: 12000 });
  });

  it("na mesma assinatura, a garantia já usada não volta", () => {
    expect(refundWindow([paid(days(-1), { status: "reembolso_pedido", refundRequestedAt: days(-0.5) })], now)).toBeNull();
    // Devolvido direto no Mercado Pago: o acesso seguiu, e o Pix seguinte é da mesma assinatura.
    expect(refundWindow([paid(days(-3), { status: "reembolsado" }), paid(days(-1), { periodEnd: days(57) })], now)).toBeNull();
  });

  it("devolve só o que foi pago na assinatura atual, dentro do prazo", () => {
    const old = paid(days(-60));
    const start = paid(days(-3));
    const early = paid(days(-2), { periodEnd: days(57) });
    expect(refundablePayments([old, start, early], now)).toEqual([start, early]);
  });

  it("ignora o que não foi pago", () => {
    expect(refundWindow([paid(days(-1), { status: "pendente", paidAt: null })], now)).toBeNull();
  });
});

describe("Pix seguinte", () => {
  it("soma 30 dias a partir do fim do período que ainda vale", () => {
    expect(nextPixPeriod(days(10), now)).toEqual({ start: days(10), end: days(40) });
  });

  it("com o período vencido, conta de agora", () => {
    expect(nextPixPeriod(days(-5), now)).toEqual({ start: now.toISOString(), end: days(30) });
    expect(nextPixPeriod(null, now)).toEqual({ start: now.toISOString(), end: days(30) });
  });

  it("o Pix anual libera 365 dias", () => {
    expect(nextPixPeriod(null, now, "anual")).toEqual({ start: now.toISOString(), end: days(365) });
  });

  it("o Pix anual soma ao fim do período que ainda vale", () => {
    expect(nextPixPeriod(days(10), now, "anual")).toEqual({ start: days(10), end: days(375) });
  });
});

describe("cobrança nova só com o Battlepass à venda", () => {
  it("fora de venda, recusa a assinatura nova e os 30 dias a mais", () => {
    expect(chargeAllowed({ onSale: false, pendingPix: false })).toBe(false);
  });

  it("o Pix que já estava pendente continua: pagar ele não abre cobrança nova", () => {
    expect(chargeAllowed({ onSale: false, pendingPix: true })).toBe(true);
  });

  it("à venda, a compra segue", () => {
    expect(chargeAllowed({ onSale: true, pendingPix: false })).toBe(true);
    expect(chargeAllowed({ onSale: true, pendingPix: true })).toBe(true);
  });
});

describe("referência no Mercado Pago", () => {
  const id = "0b9d2f3e-1c4a-4f6b-9a8e-2d7c5b3a1f00";

  it("ida e volta do Pix e da assinatura", () => {
    expect(parseBattlepassReference(pixReference(id))).toEqual({ kind: "pix", paymentId: id });
    expect(parseBattlepassReference(subscriptionReference(id))).toEqual({ kind: "assinatura", subscriptionId: id });
  });

  it("não confunde com a loja nem com lixo", () => {
    expect(parseBattlepassReference(`loja-${id}`)).toBeNull();
    expect(parseBattlepassReference("battlepass-pix-123")).toBeNull();
    expect(parseBattlepassReference(null)).toBeNull();
  });
});
