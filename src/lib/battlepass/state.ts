// Estado do Battlepass de quem está logado: regra pura, a mesma do banco (battlepass_ativo, migration 190, e
// battlepass_pedir_reembolso, migration 310). A página e os testes leem daqui.

import { BATTLEPASS, DAY_MS } from "./config";
import { contractStartOf, guaranteeEndsAt, type ContractPayment } from "./contract";
import { planoPeriodDays, type Plano } from "./plano";

export interface SubscriptionLike {
  id: string;
  /** pending | authorized | paused | cancelled */
  status: string;
  /** mp (cartão) | pix | stripe */
  provider: string;
  tier: string;
  /** mensal | anual: a frequência do cartão, ou o plano do último Pix confirmado. */
  plano: Plano;
  nextPaymentDate: string | null;
  /** Hora do cancelamento: no reembolso o acesso termina nela (o fim do período fica igual a ela). */
  cancelledAt?: string | null;
}

export interface PaymentLike extends ContractPayment {
  method: "cartao" | "pix";
  amountCents: number;
  paidAmountCents: number | null;
}

export type BattlepassView =
  | { state: "nenhum" }
  /** Cartão começado no Mercado Pago e ainda sem a primeira cobrança aprovada. */
  | { state: "aguardando_cartao"; subscriptionId: string; plano: Plano }
  | { state: "ativo"; via: "cartao" | "pix"; until: string; renews: boolean; plano: Plano }
  | { state: "encerrado"; until: string };

const time = (iso: string | null): number => (iso ? Date.parse(iso) : Number.NaN);

/** O cartão autorizado ganha a folga das novas tentativas do Mercado Pago; o resto vale até a data. */
export function accessEndsAt(sub: SubscriptionLike): number {
  const end = time(sub.nextPaymentDate);
  const grace = sub.provider === "mp" && sub.status === "authorized" ? BATTLEPASS.cardGraceDays * DAY_MS : 0;
  return end + grace;
}

/** Mesma regra de battlepass_ativo: tier battlepass, autorizado ou cancelado, período no futuro. */
export function isBattlepassActive(sub: SubscriptionLike | null, now: Date): boolean {
  if (!sub || sub.tier !== "battlepass") return false;
  if (sub.status !== "authorized" && sub.status !== "cancelled") return false;
  // Reembolso: o período acaba na hora do cancelamento, sem depender do relógio do servidor bater com o do banco.
  if (sub.status === "cancelled" && sub.cancelledAt && sub.nextPaymentDate && time(sub.nextPaymentDate) <= time(sub.cancelledAt)) return false;
  const end = accessEndsAt(sub);
  return Number.isFinite(end) && end > now.getTime();
}

export function resolveBattlepass(sub: SubscriptionLike | null, now: Date): BattlepassView {
  if (!sub || sub.tier !== "battlepass") return { state: "nenhum" };
  if (isBattlepassActive(sub, now) && sub.nextPaymentDate) {
    const via = sub.provider === "pix" ? "pix" : "cartao";
    return { state: "ativo", via, until: sub.nextPaymentDate, renews: via === "cartao" && sub.status === "authorized", plano: sub.plano };
  }
  if (sub.status === "pending" && sub.provider === "mp") return { state: "aguardando_cartao", subscriptionId: sub.id, plano: sub.plano };
  // Cartão autorizado que ainda não teve a primeira cobrança aprovada.
  if (sub.status === "authorized" && sub.provider === "mp" && !sub.nextPaymentDate) {
    return { state: "aguardando_cartao", subscriptionId: sub.id, plano: sub.plano };
  }
  if (sub.nextPaymentDate) return { state: "encerrado", until: sub.nextPaymentDate };
  return { state: "nenhum" };
}

export interface RefundWindow {
  /** Até quando dá para pedir o dinheiro de volta. */
  deadline: string;
  /** Tudo o que foi pago dentro do prazo e volta. */
  totalCents: number;
}

/**
 * O que a garantia devolve: o que foi pago na contratação atual até 7 dias depois do pagamento que a começou. Nada
 * fora do prazo, nem na contratação cuja garantia já foi usada (o pagamento que a começou não está mais pago).
 * Renovação do cartão e Pix pago com o Battlepass valendo não abrem garantia nova (contract.ts).
 */
export function refundablePayments<T extends PaymentLike>(payments: readonly T[], now: Date): T[] {
  const start = contractStartOf(payments, now);
  if (!start || start.status !== "pago") return [];
  const begin = time(start.paidAt);
  const deadline = guaranteeEndsAt(start);
  if (now.getTime() > deadline) return [];
  return payments.filter((p) => p.status === "pago" && p.paidAt && time(p.paidAt) >= begin && time(p.paidAt) <= deadline);
}

/** Garantia de 7 dias, a cada nova assinatura: o prazo e o total que volta, ou null sem garantia aberta. */
export function refundWindow(payments: readonly PaymentLike[], now: Date): RefundWindow | null {
  const refundable = refundablePayments(payments, now);
  const start = contractStartOf(payments, now);
  if (refundable.length === 0 || !start) return null;
  const totalCents = refundable.reduce((sum, p) => sum + (p.paidAmountCents ?? p.amountCents), 0);
  return { deadline: new Date(guaranteeEndsAt(start)).toISOString(), totalCents };
}

/**
 * Pode seguir com a compra? Cobrança nova (assinatura ou mais um período no Pix) só com o Battlepass à venda (chave
 * battlepass_venda, que liga com a análise das partidas pronta). O Pix já pendente é pagamento em andamento e
 * continua: pagar ele não abre cobrança nova. O webhook e a conferência não passam por aqui.
 */
export function chargeAllowed({ onSale, pendingPix }: { onSale: boolean; pendingPix: boolean }): boolean {
  return onSale || pendingPix;
}

/** De onde o próximo Pix soma o período do plano (30 dias ou 1 ano): do fim do período que ainda vale, ou de agora. */
export function nextPixPeriod(currentEnd: string | null, now: Date, plano: Plano = "mensal"): { start: string; end: string } {
  const end = time(currentEnd);
  const start = Number.isFinite(end) && end > now.getTime() ? end : now.getTime();
  return { start: new Date(start).toISOString(), end: new Date(start + planoPeriodDays(plano) * DAY_MS).toISOString() };
}
