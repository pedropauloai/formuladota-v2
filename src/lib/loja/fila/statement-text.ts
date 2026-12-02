// A frase de cada linha do extrato (decisão 30), a mesma para quem comprou (/party) e para o PPA (mesa e
// auditoria), nos três idiomas: quem desenha passa o tradutor do grupo "fila" e o formato da data. Sem tela,
// para o teste ler a frase com os textos de verdade.

import { formatPrice } from "@/lib/loja/money";
import { formatarNumero } from "@/lib/progresso/extrato";
import { PRECO_PARTIDA_SHARDS } from "@/lib/loja/shards/trocas";
import type { StatementEvent } from "./statement";

export type StatementTranslate = (key: string, values?: Record<string, string | number>) => string;

export function statementText(event: StatementEvent, t: StatementTranslate, day: (iso: string) => string): string {
  switch (event.kind) {
    case "compra":
      return event.diaria ? t("stmtDayPass", { price: formatPrice(event.cents) }) : t("stmtBought", { count: event.quantity, price: formatPrice(event.cents) });
    case "pix_fora":
      return t("stmtPixOutside", { count: event.quantity, price: formatPrice(event.cents), origin: event.origem ?? "outro" });
    case "reembolso":
      return event.boughtAt ? t("stmtRefunded", { date: day(event.boughtAt) }) : t("stmtRefundedUndated");
    case "cortesia":
      return event.matches === null ? t("stmtCourtesyOld") : t("stmtCourtesy", { count: event.matches });
    case "shards":
      return t("stmtShards", { shards: formatarNumero(PRECO_PARTIDA_SHARDS) });
    case "ajuste":
      return t("stmtAdjusted", { before: event.before, after: event.after });
    case "jogou":
      return t("stmtPlayed");
  }
}
