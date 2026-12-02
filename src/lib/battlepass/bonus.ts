// Bônus de Shards do Battlepass: o calendário dos créditos de cada pagamento. Regra pura, a mesma do banco
// (battlepass_bonus_vencimento, migration 250); quem credita é o cron, pela battlepass_bonus_rodada, na primeira
// rodada depois do vencimento. Cada período de 30 dias pago dá um crédito: o mensal, 1; o anual, 12.

import { BATTLEPASS, DAY_MS } from "./config";
import { bonusCount, type Plano } from "./plano";

export interface BonusPayment {
  plano: Plano;
  status: string;
  paidAt: string | null;
  periodStart: string | null;
}

const COUNTS_FOR_GUARANTEE = new Set(["pago", "reembolso_pedido", "reembolsado"]);
const BONUS_EVERY_MS = 30 * DAY_MS;

/** O primeiro pagamento da pessoa, o mesmo que abre a garantia de 7 dias (refundWindow e o banco). */
export function firstPaidAt(payments: readonly BonusPayment[]): string | null {
  const paid = payments.filter((p) => p.paidAt && COUNTS_FOR_GUARANTEE.has(p.status)).map((p) => Date.parse(p.paidAt as string));
  if (paid.length === 0) return null;
  return new Date(Math.min(...paid)).toISOString();
}

/**
 * Quando cada crédito do pagamento vence. O pagamento coberto pela garantia (pago até 7 dias depois do primeiro)
 * não credita antes de ela acabar: ninguém assina, troca os Shards por partida e pede o dinheiro de volta.
 */
export function bonusSchedule(payment: BonusPayment, firstPaid: string | null): string[] {
  if (!payment.periodStart) return [];
  const start = Date.parse(payment.periodStart);
  const guaranteeEnd = firstPaid ? Date.parse(firstPaid) + BATTLEPASS.guaranteeDays * DAY_MS : null;
  const covered = guaranteeEnd !== null && !!payment.paidAt && Date.parse(payment.paidAt) <= guaranteeEnd;
  return Array.from({ length: bonusCount(payment.plano) }, (_, i) => {
    const natural = start + i * BONUS_EVERY_MS;
    return new Date(covered && guaranteeEnd !== null ? Math.max(natural, guaranteeEnd) : natural).toISOString();
  });
}

/** O próximo crédito de quem assina (o primeiro vencimento depois de agora), só de pagamento pago. */
export function nextBonusAt(payments: readonly BonusPayment[], now: Date): string | null {
  const first = firstPaidAt(payments);
  const upcoming = payments
    .filter((p) => p.status === "pago")
    .flatMap((p) => bonusSchedule(p, first))
    .map((iso) => Date.parse(iso))
    .filter((t) => t > now.getTime());
  return upcoming.length ? new Date(Math.min(...upcoming)).toISOString() : null;
}
