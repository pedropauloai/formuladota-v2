// Os dois planos do Battlepass (decisão do PPA em 02/12/2026): mensal e anual. Regra pura: preço, período e o que a
// tela mostra do anual (o valor por mês e os meses grátis), tudo calculado da configuração.

import { BATTLEPASS } from "./config";

export const PLANOS = ["mensal", "anual"] as const;
export type Plano = (typeof PLANOS)[number];

export function isPlano(value: unknown): value is Plano {
  return value === "mensal" || value === "anual";
}

export function planoPriceCents(plano: Plano): number {
  return plano === "anual" ? BATTLEPASS.annualCents : BATTLEPASS.priceCents;
}

/** Dias que um Pix do plano libera (o cartão segue a data de cobrança do Mercado Pago). */
export function planoPeriodDays(plano: Plano): number {
  return plano === "anual" ? BATTLEPASS.annualDays : BATTLEPASS.periodDays;
}

/** Quantos créditos de bônus um pagamento do plano dá: um por período de 30 dias. */
export function bonusCount(plano: Plano): number {
  return plano === "anual" ? 12 : 1;
}

/** O valor por mês de um preço anual, arredondado para cima: a tela nunca mostra menos do que se paga. */
export function monthlyEquivalentCents(annualCents: number): number {
  return Math.ceil(annualCents / 12);
}

/** Meses grátis do anual frente a 12 mensais; 0 quando o anual não é um número inteiro de mensalidades. */
export function annualFreeMonths(): number {
  const paidMonths = BATTLEPASS.annualCents / BATTLEPASS.priceCents;
  if (!Number.isInteger(paidMonths) || paidMonths >= 12) return 0;
  return 12 - paidMonths;
}
