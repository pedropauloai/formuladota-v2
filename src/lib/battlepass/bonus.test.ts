import { describe, expect, it } from "vitest";
import { BATTLEPASS } from "./config";
import { bonusSchedule, firstPaidAt, nextBonusAt, type BonusPayment } from "./bonus";

const T = Date.parse("2026-12-02T15:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(T + days * DAY).toISOString();

const pay = (over: Partial<BonusPayment> = {}): BonusPayment => ({
  plano: "mensal",
  status: "pago",
  paidAt: at(0),
  periodStart: at(0),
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

  it("o primeiro mês da primeira assinatura cai no 8º dia, quando a garantia de 7 dias acaba", () => {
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

describe("primeiro pagamento e próximo crédito", () => {
  it("o primeiro pagamento conta pago, devolução pedida e devolvido, como a garantia", () => {
    const payments = [pay({ paidAt: at(5) }), pay({ status: "reembolsado", paidAt: at(1) }), pay({ status: "pendente", paidAt: null })];
    expect(firstPaidAt(payments)).toBe(at(1));
    expect(firstPaidAt([pay({ status: "pendente", paidAt: null })])).toBeNull();
  });

  it("o próximo crédito é o primeiro vencimento depois de agora, só de pagamento pago", () => {
    const annual = pay({ plano: "anual" });
    expect(nextBonusAt([annual], new Date(T + 3 * DAY))).toBe(at(7));
    expect(nextBonusAt([annual], new Date(T + 8 * DAY))).toBe(at(30));
    expect(nextBonusAt([annual], new Date(T + 400 * DAY))).toBeNull();
    expect(nextBonusAt([pay({ status: "reembolso_pedido" })], new Date(T))).toBeNull();
  });
});
