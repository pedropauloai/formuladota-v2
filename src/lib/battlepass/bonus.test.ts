import { describe, expect, it } from "vitest";
import { BATTLEPASS } from "./config";
import { bonusSchedule, nextBonusAt, type BonusPayment } from "./bonus";

const T = Date.parse("2026-12-02T15:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(T + days * DAY).toISOString();

let seq = 0;
const pay = (over: Partial<BonusPayment> = {}): BonusPayment => ({
  id: `pag-${String((seq += 1)).padStart(3, "0")}`,
  subscriptionId: "sub-pix",
  method: "pix",
  plano: "mensal",
  status: "pago",
  paidAt: at(0),
  periodStart: at(0),
  periodEnd: at(30),
  refundRequestedAt: null,
  ...over,
});

describe("calendário do bônus de Shards", () => {
  it("o anual são 12 créditos, um a cada 30 dias, nunca os 18.000 de uma vez", () => {
    const renewal = pay({ plano: "anual", paidAt: at(40), periodStart: at(40) });
    const schedule = bonusSchedule(renewal, at(0));
    expect(schedule).toHaveLength(12);
    expect(schedule[0]).toBe(at(40));
    expect(schedule[11]).toBe(at(40 + 11 * 30));
    for (let i = 1; i < schedule.length; i += 1) {
      expect(Date.parse(schedule[i]!) - Date.parse(schedule[i - 1]!)).toBe(30 * DAY);
    }
    expect(schedule.length * BATTLEPASS.bonusShards).toBe(18000);
  });

  it("o mensal é um crédito só", () => {
    expect(bonusSchedule(pay({ paidAt: at(40), periodStart: at(40) }), at(0))).toEqual([at(40)]);
  });

  it("o primeiro mês de uma assinatura nova cai no 8º dia, quando a garantia de 7 dias acaba", () => {
    expect(bonusSchedule(pay(), at(0))).toEqual([at(7)]);
    const annual = bonusSchedule(pay({ plano: "anual" }), at(0));
    expect(annual[0]).toBe(at(7));
    expect(annual[1]).toBe(at(30));
  });

  it("renovação credita no começo do período, sem esperar a garantia", () => {
    expect(bonusSchedule(pay({ paidAt: at(29), periodStart: at(30) }), at(0))).toEqual([at(30)]);
  });

  it("Pix pago dentro da garantia que soma depois do período atual credita quando o período dele começa", () => {
    expect(bonusSchedule(pay({ paidAt: at(2), periodStart: at(30) }), at(0))).toEqual([at(30)]);
  });

  it("sem período gravado, nada a creditar", () => {
    expect(bonusSchedule(pay({ periodStart: null }), at(0))).toEqual([]);
  });
});

describe("próximo crédito, a cada contratação", () => {
  it("o próximo crédito é o primeiro vencimento depois de agora, só de pagamento pago", () => {
    const annual = pay({ plano: "anual", periodEnd: at(365) });
    expect(nextBonusAt([annual], new Date(T + 3 * DAY))).toBe(at(7));
    expect(nextBonusAt([annual], new Date(T + 8 * DAY))).toBe(at(30));
    expect(nextBonusAt([annual], new Date(T + 400 * DAY))).toBeNull();
    expect(nextBonusAt([pay({ status: "reembolso_pedido" })], new Date(T))).toBeNull();
  });

  it("na volta depois de vencer, o 1º crédito da assinatura nova espera o 8º dia de novo", () => {
    const old = pay({ paidAt: at(-60), periodStart: at(-60), periodEnd: at(-30) });
    const back = pay({ paidAt: at(0), periodStart: at(0), periodEnd: at(30) });
    expect(nextBonusAt([old, back], new Date(T + 3 * DAY))).toBe(at(7));
  });

  it("na volta depois do reembolso, também", () => {
    const refunded = pay({ status: "reembolso_pedido", paidAt: at(-5), periodStart: at(-5), periodEnd: at(25), refundRequestedAt: at(-4) });
    const back = pay({ paidAt: at(0), periodStart: at(0), periodEnd: at(30) });
    expect(nextBonusAt([refunded, back], new Date(T + 1 * DAY))).toBe(at(7));
  });

  it("a renovação do cartão credita no começo do período, sem esperar de novo", () => {
    const first = pay({ method: "cartao", subscriptionId: "sub-cartao", paidAt: at(-30), periodStart: at(-30), periodEnd: at(0) });
    const renewal = pay({ method: "cartao", subscriptionId: "sub-cartao", paidAt: at(0.5), periodStart: at(0.5), periodEnd: at(30) });
    expect(nextBonusAt([first, renewal], new Date(T))).toBe(at(0.5));
  });
});
