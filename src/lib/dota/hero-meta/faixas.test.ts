import { describe, expect, it } from "vitest";
import { FAIXAS, buildPairOf, faixaFromRankTier, isFaixa, stratzBrackets, stratzPair } from "./faixas";

describe("faixas do meta", () => {
  it("vão do Imortal ao Arauto e Guardião, nessa ordem", () => {
    expect(FAIXAS).toEqual(["imm", "di", "la", "ca", "hg"]);
  });

  it("a medalha da Valve escolhe a faixa de quem está logado", () => {
    expect(faixaFromRankTier(80)).toBe("imm");
    expect(faixaFromRankTier(75)).toBe("di");
    expect(faixaFromRankTier(61)).toBe("la");
    expect(faixaFromRankTier(52)).toBe("la");
    expect(faixaFromRankTier(45)).toBe("ca");
    expect(faixaFromRankTier(31)).toBe("ca");
    expect(faixaFromRankTier(25)).toBe("hg");
    expect(faixaFromRankTier(11)).toBe("hg");
  });

  it("sem medalha pública (ou sem calibrar) não escolhe faixa", () => {
    expect(faixaFromRankTier(null)).toBeNull();
    expect(faixaFromRankTier(undefined)).toBeNull();
    expect(faixaFromRankTier(0)).toBeNull();
  });

  it("a build da STRATZ só existe por par de medalhas: o Imortal usa o par Divino e Imortal", () => {
    expect(buildPairOf("imm")).toBe("di");
    expect(buildPairOf("di")).toBe("di");
    expect(buildPairOf("hg")).toBe("hg");
    expect(stratzPair("di")).toBe("DIVINE_IMMORTAL");
    expect(stratzPair("hg")).toBe("HERALD_GUARDIAN");
  });

  it("a lista pede cada medalha da faixa ao dia a dia da STRATZ", () => {
    expect(stratzBrackets("imm")).toEqual(["IMMORTAL"]);
    expect(stratzBrackets("di")).toEqual(["DIVINE", "IMMORTAL"]);
    expect(stratzBrackets("ca")).toEqual(["CRUSADER", "ARCHON"]);
  });

  it("valor da URL fora da lista não é faixa", () => {
    expect(isFaixa("la")).toBe(true);
    expect(isFaixa("LA")).toBe(false);
    expect(isFaixa(undefined)).toBe(false);
  });
});
