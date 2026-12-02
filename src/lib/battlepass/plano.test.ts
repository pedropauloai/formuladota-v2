import { describe, expect, it } from "vitest";
import { BATTLEPASS } from "./config";
import { annualFreeMonths, isPlano, monthlyEquivalentCents, planoPeriodDays, planoPriceCents } from "./plano";

describe("plano anual", () => {
  it("custa 10 vezes o mensal: é o que sustenta os 2 meses grátis da tela", () => {
    expect(BATTLEPASS.annualCents).toBe(BATTLEPASS.priceCents * 10);
    expect(annualFreeMonths()).toBe(2);
  });

  it("o valor por mês do anual arredonda para cima, nunca mostra menos do que se paga", () => {
    expect(monthlyEquivalentCents(89900)).toBe(7492);
    expect(monthlyEquivalentCents(120000)).toBe(10000);
    expect(monthlyEquivalentCents(BATTLEPASS.annualCents) * 12).toBeGreaterThanOrEqual(BATTLEPASS.annualCents);
  });

  it("cada plano tem o preço e o período dele", () => {
    expect(planoPriceCents("mensal")).toBe(BATTLEPASS.priceCents);
    expect(planoPriceCents("anual")).toBe(BATTLEPASS.annualCents);
    expect(planoPeriodDays("mensal")).toBe(30);
    expect(planoPeriodDays("anual")).toBe(365);
  });

  it("só aceita os dois planos", () => {
    expect(isPlano("mensal")).toBe(true);
    expect(isPlano("anual")).toBe(true);
    expect(isPlano("semestral")).toBe(false);
    expect(isPlano(undefined)).toBe(false);
  });
});

describe("bônus de Shards", () => {
  it("o bônus do mês paga uma partida no time do PPA, como a tela promete", async () => {
    const { PRECO_PARTIDA_SHARDS } = await import("@/lib/loja/shards/trocas");
    expect(BATTLEPASS.bonusShards).toBeGreaterThanOrEqual(PRECO_PARTIDA_SHARDS);
  });
});
