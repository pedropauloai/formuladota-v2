import { describe, expect, it } from "vitest";
import { benefitsStartAt, contractStartOf, contractStarts, type ContractPayment } from "./contract";

const T = Date.parse("2026-12-02T15:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(T + days * DAY).toISOString();
const when = (days: number) => new Date(T + days * DAY);

let seq = 0;
/** Pix de 30 dias pago no dia `paidDay`, com o período começando no pagamento. */
const pix = (paidDay: number, over: Partial<ContractPayment> = {}): ContractPayment => ({
  id: `pag-${String((seq += 1)).padStart(3, "0")}`,
  subscriptionId: "sub-pix",
  method: "pix",
  status: "pago",
  paidAt: at(paidDay),
  periodEnd: at(paidDay + 30),
  refundRequestedAt: null,
  ...over,
});
/** Cobrança do cartão da assinatura `subscriptionId` no dia `paidDay`. */
const card = (subscriptionId: string, paidDay: number, over: Partial<ContractPayment> = {}): ContractPayment =>
  pix(paidDay, { subscriptionId, method: "cartao", ...over });

describe("contratação nova do Battlepass", () => {
  it("a primeira assinatura começa uma contratação", () => {
    const first = pix(0);
    expect(contractStarts([first])).toEqual([first]);
    expect(contractStartOf([first], when(3))).toBe(first);
  });

  it("a renovação do cartão continua a contratação, mesmo cobrada depois do fim do período (nova tentativa do Mercado Pago)", () => {
    const first = card("sub-a", 0);
    const renewal = card("sub-a", 30);
    const late = card("sub-a", 62);
    expect(contractStarts([first, renewal, late])).toEqual([first]);
    expect(contractStartOf([first, renewal, late], when(63))).toBe(first);
  });

  it("o Pix pago com o Battlepass valendo continua a contratação, o adiantado também", () => {
    const first = pix(0);
    const extra = pix(29, { periodEnd: at(60) });
    const early = pix(2, { periodEnd: at(90) });
    expect(contractStarts([extra, first, early])).toEqual([first]);
  });

  it("a assinatura nova no cartão feita com o Pix valendo continua a contratação", () => {
    const first = pix(0);
    const cardStart = card("sub-b", 20);
    expect(contractStarts([first, cardStart])).toEqual([first]);
  });

  it("a volta depois de vencer é contratação nova, no Pix e no cartão", () => {
    const first = pix(0);
    const back = pix(35);
    expect(contractStarts([first, back])).toEqual([first, back]);
    const cancelledCard = card("sub-a", 0);
    const newCard = card("sub-c", 31);
    expect(contractStarts([cancelledCard, newCard])).toEqual([cancelledCard, newCard]);
  });

  it("a volta depois do reembolso pela garantia é contratação nova, mesmo dentro do período devolvido", () => {
    const refunded = pix(0, { status: "reembolso_pedido", refundRequestedAt: at(2) });
    const back = pix(3);
    expect(contractStarts([refunded, back])).toEqual([refunded, back]);
    expect(contractStartOf([refunded, back], when(4))).toBe(back);
  });

  it("a devolução feita direto no Mercado Pago não corta o acesso: o Pix seguinte continua a contratação", () => {
    const refundedAtMp = pix(0, { status: "reembolsado" });
    const next = pix(10);
    expect(contractStarts([refundedAtMp, next])).toEqual([refundedAtMp]);
  });

  it("pagamento pendente, expirado, cancelado ou em revisão não conta", () => {
    const others = ["pendente", "expirado", "cancelado", "em_revisao"].map((status) => pix(0, { status }));
    expect(contractStarts(others)).toEqual([]);
    expect(contractStartOf(others, when(1))).toBeNull();
  });

  it("a contratação de um pagamento é a última que começou até ele", () => {
    const first = pix(0);
    const back = pix(40);
    const extra = pix(45, { periodEnd: at(100) });
    const payments = [first, back, extra];
    expect(contractStartOf(payments, new Date(Date.parse(extra.paidAt as string)))).toBe(back);
    expect(contractStartOf(payments, when(20))).toBe(first);
  });
});

describe("bônus e análise na live só no 8º dia de cada contratação", () => {
  it("na primeira assinatura, até o fim do 7º dia diz quando começam; no 8º dia, nada a esperar", () => {
    const first = pix(0);
    expect(benefitsStartAt([first], when(0))).toBe(at(7));
    expect(benefitsStartAt([first], when(6.9))).toBe(at(7));
    expect(benefitsStartAt([first], when(7.01))).toBeNull();
  });

  it("na volta depois de vencer, espera de novo 7 dias", () => {
    const payments = [pix(0), pix(40)];
    expect(benefitsStartAt(payments, when(41))).toBe(at(47));
    expect(benefitsStartAt(payments, when(48))).toBeNull();
  });

  it("renovação do cartão e Pix com o Battlepass valendo não fazem esperar de novo", () => {
    expect(benefitsStartAt([card("sub-a", 0), card("sub-a", 30)], when(31))).toBeNull();
    expect(benefitsStartAt([pix(0), pix(25)], when(26))).toBeNull();
  });

  it("sem pagamento (Battlepass criado à mão), nada a esperar", () => {
    expect(benefitsStartAt([], when(0))).toBeNull();
  });
});
