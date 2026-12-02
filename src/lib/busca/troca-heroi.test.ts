import { describe, expect, it } from "vitest";
import { funcaoNaTroca, trocaHref, type TrocaDeHeroi } from "./troca-heroi";

// Tinker no meio (função 2) em Imortal, com as funções de verdade de alguns heróis na faixa.
const TINKER_MEIO_IMORTAL: TrocaDeHeroi = {
  faixa: "imm",
  position: 2,
  tab: "build",
  funcoes: { 34: [2], 74: [2], 5: [5, 4], 1: [1], 8: [1, 2] },
};

describe("troca de herói na ficha", () => {
  it("Tinker no meio em Imortal vira Invoker no meio em Imortal", () => {
    expect(trocaHref("invoker", 74, TINKER_MEIO_IMORTAL)).toBe("/meta/invoker?position=2&faixa=imm");
  });

  it("sem a função para o outro herói, cai na função que ele mais joga", () => {
    expect(trocaHref("crystal-maiden", 5, TINKER_MEIO_IMORTAL)).toBe("/meta/crystal-maiden?position=5&faixa=imm");
    expect(trocaHref("anti-mage", 1, TINKER_MEIO_IMORTAL)).toBe("/meta/anti-mage?position=1&faixa=imm");
  });

  it("função que é dele, mesmo não sendo a que ele mais joga, fica", () => {
    expect(trocaHref("juggernaut", 8, TINKER_MEIO_IMORTAL)).toBe("/meta/juggernaut?position=2&faixa=imm");
  });

  it("mantém a faixa e a aba", () => {
    const naLendaEmConfrontos: TrocaDeHeroi = { ...TINKER_MEIO_IMORTAL, faixa: "la", tab: "confrontos" };
    expect(trocaHref("invoker", 74, naLendaEmConfrontos)).toBe("/meta/invoker?position=2&faixa=la&aba=confrontos");
    expect(trocaHref("crystal-maiden", 5, naLendaEmConfrontos)).toBe("/meta/crystal-maiden?position=5&faixa=la&aba=confrontos");
  });

  it("herói sem partida na faixa fica com a função de agora", () => {
    expect(trocaHref("largo", 155, TINKER_MEIO_IMORTAL)).toBe("/meta/largo?position=2&faixa=imm");
  });

  it("a regra da função, sozinha", () => {
    expect(funcaoNaTroca([5, 4], 2)).toBe(5);
    expect(funcaoNaTroca([1, 2], 2)).toBe(2);
    expect(funcaoNaTroca([], 3)).toBe(3);
    expect(funcaoNaTroca(undefined, 4)).toBe(4);
  });
});
