// Bônus de Shards do Battlepass: o calendário dos créditos de cada pagamento. Regra pura, a mesma do banco
// (battlepass_bonus_vencimento, migration 310); quem credita é o cron, pela battlepass_bonus_rodada (migration 250), na
// primeira rodada depois do vencimento. Cada período de 30 dias pago dá um crédito: o mensal, 1; o anual, 12.

import { BATTLEPASS, DAY_MS } from "./config";
import { contractStartOf, type ContractPayment } from "./contract";
import { bonusCount, type Plano } from "./plano";

export interface BonusPayment extends ContractPayment {
  plano: Plano;
  periodStart: string | null;
}

const BONUS_EVERY_MS = 30 * DAY_MS;

/**
 * Quando cada crédito do pagamento vence. `contractStart` é a hora do pagamento que começou a contratação dele
 * (contract.ts). O pagamento coberto pela garantia dessa contratação (pago até 7 dias depois do começo) não credita
 * antes de ela acabar, no 8º dia: ninguém assina, troca os Shards por partida e pede o dinheiro de volta.
 */
export function bonusSchedule(payment: BonusPayment, contractStart: string | null): string[] {
  if (!payment.periodStart) return [];
  const start = Date.parse(payment.periodStart);
  const guaranteeEnd = contractStart ? Date.parse(contractStart) + BATTLEPASS.guaranteeDays * DAY_MS : null;
  const covered = guaranteeEnd !== null && !!payment.paidAt && Date.parse(payment.paidAt) <= guaranteeEnd;
  return Array.from({ length: bonusCount(payment.plano) }, (_, i) => {
    const natural = start + i * BONUS_EVERY_MS;
    return new Date(covered && guaranteeEnd !== null ? Math.max(natural, guaranteeEnd) : natural).toISOString();
  });
}

/** O próximo crédito de quem assina (o primeiro vencimento depois de agora), só de pagamento pago. */
export function nextBonusAt(payments: readonly BonusPayment[], now: Date): string | null {
  const upcoming = payments
    .filter((p) => p.status === "pago" && p.paidAt)
    .flatMap((p) => bonusSchedule(p, contractStartOf(payments, new Date(p.paidAt as string))?.paidAt ?? null))
    .map((iso) => Date.parse(iso))
    .filter((t) => t > now.getTime());
  return upcoming.length ? new Date(Math.min(...upcoming)).toISOString() : null;
}
