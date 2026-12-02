import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import pt from "../../../../messages/pt.json";
import en from "../../../../messages/en.json";
import es from "../../../../messages/es.json";
import { formatPrice } from "@/lib/loja/money";
import type { StatementEvent } from "./statement";
import { statementText, type StatementTranslate } from "./statement-text";

// A frase de cada linha do extrato com os textos de verdade (messages/*.json), como a /party e a mesa mostram.

const DAY = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
const day = (iso: string) => DAY.format(new Date(iso));

function textIn(messages: Record<string, unknown>, locale: string, event: StatementEvent): string {
  // Com os textos lidos como objeto genérico, o tipo do tradutor não conhece as chaves; a chave que faltar
  // volta como o nome dela, e a comparação com a frase esperada falha.
  const t = createTranslator({ locale, messages, namespace: "fila" }) as unknown as StatementTranslate;
  return statementText(event, t, day);
}

const at = "2026-11-30T23:00:00.000Z";
const pix = (origem: "livepix" | "pix" | "doacao" | "outro" | null, quantity = 3, cents = 5250): StatementEvent => ({ kind: "pix_fora", at, quantity, cents, origem });

describe("statementText", () => {
  it("o Pix fora da loja leva a origem, a quantidade e o valor", () => {
    expect(textIn(pt, "pt", pix("livepix"))).toBe(`Pix fora da loja (LivePix): 3 partidas · ${formatPrice(5250)}`);
    expect(textIn(pt, "pt", pix("pix", 1, 1500))).toBe(`Pix fora da loja (Pix direto): 1 partida · ${formatPrice(1500)}`);
    expect(textIn(pt, "pt", pix("outro"))).toBe(`Pix fora da loja: 3 partidas · ${formatPrice(5250)}`);
    expect(textIn(pt, "pt", pix(null))).toBe(`Pix fora da loja: 3 partidas · ${formatPrice(5250)}`);
    // Doação que o PPA converte em saldo (migration 213): o extrato diz que foi doação.
    expect(textIn(pt, "pt", pix("doacao", 41, 50000))).toBe(`Doação convertida: 41 partidas · ${formatPrice(50000)}`);
  });

  it("o Pix fora da loja também em inglês e espanhol", () => {
    expect(textIn(en, "en", pix("livepix"))).toBe(`Pix outside the store (LivePix): 3 matches · ${formatPrice(5250)}`);
    expect(textIn(es, "es", pix("pix", 1, 1500))).toBe(`Pix fuera de la tienda (Pix directo): 1 partida · ${formatPrice(1500)}`);
  });

  it("as outras linhas seguem com a mesma frase", () => {
    const cases: [StatementEvent, string][] = [
      [{ kind: "compra", at, quantity: 10, cents: 12000, diaria: false }, `Compra de 10 partidas · ${formatPrice(12000)}`],
      [{ kind: "compra", at, quantity: 1, cents: 2500, diaria: true }, `Vaga do dia · ${formatPrice(2500)}, que virou 2 partidas`],
      [{ kind: "reembolso", at, boughtAt: "2026-11-29T23:00:00.000Z" }, "Compra de 29/11/2026 cancelada ou reembolsada"],
      [{ kind: "reembolso", at, boughtAt: null }, "Compra cancelada ou reembolsada"],
      [{ kind: "cortesia", at, matches: 2 }, "Cortesia do PPA: 2 partidas"],
      [{ kind: "cortesia", at, matches: null }, "Cortesia do PPA"],
      [{ kind: "ajuste", at, before: 7, after: 4 }, "O PPA mudou o saldo de 7 para 4"],
      [{ kind: "jogou", at, matchId: "8881277429" }, "Partida jogada com o PPA"],
      [{ kind: "shards", at }, "Troca de 1.500 Shards: 1 partida"],
    ];
    for (const [event, text] of cases) expect(textIn(pt, "pt", event)).toBe(text);
  });
});
