import { describe, expect, it } from "vitest";
import { eventText } from "./notify-text";

const base = { userId: "u1", isTest: false };

describe("aviso do Battlepass no Discord", () => {
  it("a venda no cartão diz o plano e o valor efetivamente cobrado", () => {
    expect(eventText({ ...base, kind: "assinou_cartao", plano: "mensal", amountCents: 4700 }, "Fulano")).toBe("Fulano assinou o Battlepass mensal no cartão (R$ 47,00 por mês).");
    expect(eventText({ ...base, kind: "assinou_cartao", plano: "anual", amountCents: 59900 }, "Fulano")).toBe("Fulano assinou o Battlepass anual no cartão (R$ 599,00 por ano).");
  });

  it("a renovação no cartão diz o plano", () => {
    expect(eventText({ ...base, kind: "renovou_cartao", plano: "anual", amountCents: 89900 }, "Fulano")).toBe("Fulano renovou o Battlepass anual no cartão (R$ 899,00).");
  });

  it("o Pix diz o período do plano e até quando vale, com o ano", () => {
    const until = "2027-12-02T15:00:00Z";
    expect(eventText({ ...base, kind: "pagou_pix", plano: "anual", amountCents: 89900, until }, "Fulano")).toBe(
      "Fulano pagou 1 ano de Battlepass no Pix (R$ 899,00), até 2 de dezembro de 2027."
    );
    expect(eventText({ ...base, kind: "pagou_pix", plano: "mensal", amountCents: 8990, until }, "Fulano")).toBe(
      "Fulano pagou 30 dias de Battlepass no Pix (R$ 89,90), até 2 de dezembro de 2027."
    );
  });

  it("o reembolso diz de que plano é o dinheiro a devolver", () => {
    expect(eventText({ ...base, kind: "reembolso", totalCents: 89900, mpPaymentIds: ["123"], planos: ["anual"] }, "Fulano")).toBe(
      "Fulano pediu o dinheiro de volta na garantia de 7 dias (plano anual). Devolver R$ 899,00 no Mercado Pago (pagamento 123). O acesso já foi encerrado."
    );
    expect(eventText({ ...base, kind: "reembolso", totalCents: 98890, mpPaymentIds: [], planos: ["mensal", "anual", "mensal"] }, "Fulano")).toContain(
      "(planos mensal e anual)"
    );
  });

  it("nome do jogador vai como texto, sem formatação nem menção", () => {
    expect(eventText({ ...base, kind: "assinou_cartao", plano: "mensal", amountCents: 4700 }, "@everyone *x*")).toContain(String.raw`\@everyone \*x\*`);
  });
});
