// O texto do aviso do Battlepass no canal de vendas do Discord. Regra pura: o envio fica em notify.ts. Cada aviso diz
// o plano (mensal ou anual), para o PPA saber o que vendeu e o que devolver.

import { BATTLEPASS, formatBrl } from "./config";
import { planoPriceCents, type Plano } from "./plano";

export type BattlepassEvent =
  | { kind: "assinou_cartao"; userId: string; isTest: boolean; plano: Plano }
  | { kind: "renovou_cartao"; userId: string; isTest: boolean; plano: Plano; amountCents: number }
  | { kind: "pagou_pix"; userId: string; isTest: boolean; plano: Plano; amountCents: number; until: string }
  | { kind: "reembolso"; userId: string; isTest: boolean; totalCents: number; mpPaymentIds: string[]; planos: Plano[] }
  | { kind: "revisar"; userId: string; isTest: boolean; reason: string };

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

// Nome do jogador vai como texto: nada de formatação nem menção injetada.
const safe = (text: string) => text.replace(/([`*_~|>@\\])/g, "\\$1");

const PERIODO: Record<Plano, string> = { mensal: "30 dias", anual: "1 ano" };
const UNIDADE: Record<Plano, string> = { mensal: "por mês", anual: "por ano" };

/** "(plano anual)" ou "(planos mensal e anual)", sem repetir. */
function planosDoReembolso(planos: readonly Plano[]): string {
  const unicos = [...new Set(planos)];
  if (unicos.length === 0) return "";
  return unicos.length === 1 ? ` (plano ${unicos[0]})` : ` (planos ${unicos.join(" e ")})`;
}

export function eventText(event: BattlepassEvent, name: string): string {
  const who = safe(name);
  switch (event.kind) {
    case "assinou_cartao":
      return `${who} assinou o Battlepass ${event.plano} no cartão (${formatBrl(planoPriceCents(event.plano))} ${UNIDADE[event.plano]}).`;
    case "renovou_cartao":
      return `${who} renovou o Battlepass ${event.plano} no cartão (${formatBrl(event.amountCents)}).`;
    case "pagou_pix":
      return `${who} pagou ${PERIODO[event.plano]} de Battlepass no Pix (${formatBrl(event.amountCents)}), até ${DATE.format(new Date(event.until))}.`;
    case "reembolso":
      return (
        `${who} pediu o dinheiro de volta na garantia de ${BATTLEPASS.guaranteeDays} dias${planosDoReembolso(event.planos)}. ` +
        `Devolver ${formatBrl(event.totalCents)} no Mercado Pago` +
        (event.mpPaymentIds.length ? ` (pagamento ${event.mpPaymentIds.join(", ")}).` : ".") +
        " O acesso já foi encerrado."
      );
    case "revisar":
      return `Battlepass de ${who} precisa de revisão: ${safe(event.reason)}.`;
  }
}
