import { describe, expect, it } from "vitest";
import { XP_SOURCE_LABELS } from "@/lib/levels";
import { chaveDoQuiz, comSinal, formatarNumero, linhasVisiveis, paraLinhaExtrato, rotuloDaLinha } from "./extrato";

describe("motivo de cada linha do extrato", () => {
  it("toda origem que o banco aceita tem rótulo em português", () => {
    // As origens da check constraint da migration 218.
    const origens = ["saldo_anterior", "nivel", "nivel_estorno", "party", "compra", "reembolso", "marco", "quiz", "legado"];
    for (const origem of origens) expect(XP_SOURCE_LABELS[origem], origem).toBeTruthy();
  });

  it("compra e reembolso mostram o produto, sem repetir o prefixo do banco", () => {
    expect(rotuloDaLinha({ origem: "compra", descricao: "Compra: Vaga na party da live" })).toEqual({
      titulo: "Compra na loja",
      detalhe: "Vaga na party da live",
    });
    expect(rotuloDaLinha({ origem: "reembolso", descricao: "Reembolso: Vaga na party da live" })).toEqual({
      titulo: "Compra reembolsada",
      detalhe: "Vaga na party da live",
    });
  });

  it("nível e marco mostram qual foi", () => {
    expect(rotuloDaLinha({ origem: "nivel", descricao: "Nível 3" })).toEqual({ titulo: "Subiu de nível", detalhe: "Nível 3" });
    expect(rotuloDaLinha({ origem: "nivel_estorno", descricao: "Nível 3" }).detalhe).toBe("Nível 3");
    expect(rotuloDaLinha({ origem: "marco", descricao: "10 partidas com o PPA" })).toEqual({
      titulo: "Marco",
      detalhe: "10 partidas com o PPA",
    });
  });

  it("partida, quiz e saldo anterior não repetem o título no detalhe", () => {
    expect(rotuloDaLinha({ origem: "party", descricao: "Partida com o PPA" })).toEqual({ titulo: "Partida com o PPA", detalhe: null });
    expect(rotuloDaLinha({ origem: "quiz", descricao: "Pergunta do quiz" }).detalhe).toBeNull();
    expect(rotuloDaLinha({ origem: "saldo_anterior", descricao: "Saldo de antes do extrato" })).toEqual({
      titulo: "Saldo anterior",
      detalhe: null,
    });
  });

  it("origem desconhecida usa a descrição do banco como título", () => {
    expect(rotuloDaLinha({ origem: "nova", descricao: "Check-in na live" })).toEqual({ titulo: "Check-in na live", detalhe: null });
  });
});

describe("valores do extrato", () => {
  it("a linha que nasceu paga sem crédito fica fora da tela", () => {
    const linhas = [
      { xp: 0, shards: 0, id: 1 },
      { xp: 100, shards: 200, id: 2 },
      { xp: -15, shards: 0, id: 3 },
    ];
    expect(linhasVisiveis(linhas).map((l) => l.id)).toEqual([2, 3]);
  });

  it("sinal de mais e de menos, com separador de milhar", () => {
    expect(comSinal(1300)).toBe("+1.300");
    expect(comSinal(-250)).toBe("−250");
    expect(comSinal(0)).toBe("");
    expect(formatarNumero(50700)).toBe("50.700");
  });

  it("a mesma pergunta do quiz tem a mesma chave para a mesma pessoa", () => {
    expect(chaveDoQuiz("u1", "p7")).toBe("u1:p7");
    expect(chaveDoQuiz("u1", "p7")).not.toBe(chaveDoQuiz("u2", "p7"));
  });

  it("linha do banco vira a da tela", () => {
    expect(
      paraLinhaExtrato({ id: 9, xp: 100, shards: 200, origem: "party", descricao: "Partida com o PPA", nivel: null, criado_em: "2026-12-01T22:00:00Z" })
    ).toEqual({ id: 9, xp: 100, shards: 200, origem: "party", descricao: "Partida com o PPA", nivel: null, criadoEm: "2026-12-01T22:00:00Z" });
  });
});
