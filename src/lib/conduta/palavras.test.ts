import { describe, expect, it } from "vitest";
import { acharPalavras, compilarLista, normalizarTexto } from "./palavras";

describe("normalização do texto", () => {
  it("tira maiúscula, acento e pontuação, e troca número por letra", () => {
    expect(normalizarTexto("Você é um LIXÔ, l1x0!!")).toBe("voce e um lixo lixo");
  });

  it("junta espaços e trata quebra de linha como espaço", () => {
    expect(normalizarTexto("  seu \n\t burro  ")).toBe("seu burro");
  });
});

describe("busca na lista de palavras", () => {
  const lista = compilarLista(["lixo", "se mata", "Inútil"]);

  it("acha a palavra inteira, com letra repetida", () => {
    expect(acharPalavras("seu lixoooo", lista)).toEqual(["lixo"]);
    expect(acharPalavras("LIIIXO de time", lista)).toEqual(["lixo"]);
  });

  it("não acha dentro de outra palavra", () => {
    expect(acharPalavras("joga na lixeira", lista)).toEqual([]);
    expect(acharPalavras("relixo", lista)).toEqual([]);
  });

  it("acha expressão de mais de uma palavra", () => {
    expect(acharPalavras("vai, SE   MATA", lista)).toEqual(["se mata"]);
  });

  it("o termo da lista passa pela mesma normalização", () => {
    expect(acharPalavras("time inutil demais", lista)).toEqual(["inutil"]);
  });

  it("número no lugar da letra não escapa", () => {
    expect(acharPalavras("l1x0", lista)).toEqual(["lixo"]);
  });

  it("cada termo aparece uma vez, na ordem da lista", () => {
    expect(acharPalavras("se mata lixo, lixo", lista)).toEqual(["lixo", "se mata"]);
  });

  it("lista vazia ou com termo em branco não acha nada", () => {
    expect(acharPalavras("lixo", compilarLista([]))).toEqual([]);
    expect(acharPalavras("lixo", compilarLista(["  ", ""]))).toEqual([]);
  });

  it("texto sem letra nenhuma não quebra", () => {
    expect(acharPalavras("!!! ??? ...", lista)).toEqual([]);
    expect(acharPalavras("", lista)).toEqual([]);
  });
});
