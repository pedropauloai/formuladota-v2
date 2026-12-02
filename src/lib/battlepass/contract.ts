// A contratação do Battlepass (spec: docs/battlepass/spec.md, "Garantia a cada assinatura nova"). Contratação nova é o
// pagamento feito quando a pessoa não tinha o Battlepass pago valendo: a primeira vez, ou a volta depois de vencer,
// de cancelar ou do reembolso. A renovação do cartão e o Pix pago com o Battlepass valendo continuam a contratação.
// A garantia de 7 dias, o 1º crédito do bônus de Shards e a análise na live contam do começo de cada contratação.
// Regra pura, a mesma do banco (battlepass_contratacao, migration 310).

import { BATTLEPASS, DAY_MS } from "./config";

export interface ContractPayment {
  id: string;
  subscriptionId: string;
  /** cartao | pix */
  method: string;
  status: string;
  paidAt: string | null;
  periodEnd: string | null;
  /** O pedido de reembolso pela garantia: o acesso acabou nessa hora. */
  refundRequestedAt: string | null;
}

/** Os pagamentos que viraram dinheiro: o pago e o devolvido (a garantia daquela contratação já foi usada). */
const COUNTS = new Set(["pago", "reembolso_pedido", "reembolsado"]);

const time = (iso: string | null): number => (iso ? Date.parse(iso) : Number.NaN);

/** A ordem do banco: a hora do pagamento e, no empate, o id. */
function byPaidAt(a: ContractPayment, b: ContractPayment): number {
  return time(a.paidAt) - time(b.paidAt) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** Até quando o pagamento deixou o Battlepass valendo: o fim do período, ou a hora do reembolso pela garantia. */
function coveredUntil(q: ContractPayment): number {
  const end = q.periodEnd ? time(q.periodEnd) : time(q.paidAt);
  return q.refundRequestedAt ? Math.min(end, time(q.refundRequestedAt)) : end;
}

/**
 * O pagamento `p` continua a contratação de `q` (pago antes dele): foi pago com o período de `q` valendo, ou é a
 * cobrança seguinte da mesma assinatura no cartão (a nova tentativa do Mercado Pago pode cair depois do fim do período).
 */
function continues(q: ContractPayment, p: ContractPayment): boolean {
  if (time(p.paidAt) < coveredUntil(q)) return true;
  return p.method === "cartao" && q.method === "cartao" && q.subscriptionId === p.subscriptionId;
}

/** Os pagamentos que começaram uma contratação, do mais antigo para o mais novo. */
export function contractStarts<T extends ContractPayment>(payments: readonly T[]): T[] {
  const counted = payments.filter((p) => p.paidAt && COUNTS.has(p.status)).sort(byPaidAt);
  return counted.filter((p, i) => !counted.slice(0, i).some((q) => continues(q, p)));
}

/** O pagamento que começou a contratação que vale em `at`: a última que começou até ali. */
export function contractStartOf<T extends ContractPayment>(payments: readonly T[], at: Date): T | null {
  const starts = contractStarts(payments).filter((p) => time(p.paidAt) <= at.getTime());
  return starts[starts.length - 1] ?? null;
}

/** O fim da garantia de 7 dias de uma contratação; depois dele começa o 8º dia. */
export function guaranteeEndsAt(start: ContractPayment): number {
  return time(start.paidAt) + BATTLEPASS.guaranteeDays * DAY_MS;
}

/**
 * Quando o bônus e a análise na live começam para quem está na garantia da contratação atual (o 8º dia). Null quando
 * não há o que esperar: a garantia já acabou, ou não há pagamento (o Battlepass criado à mão).
 */
export function benefitsStartAt(payments: readonly ContractPayment[], now: Date): string | null {
  const start = contractStartOf(payments, now);
  if (!start) return null;
  const end = guaranteeEndsAt(start);
  return now.getTime() <= end ? new Date(end).toISOString() : null;
}
