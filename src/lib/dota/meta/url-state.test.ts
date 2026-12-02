import { describe, expect, it } from "vitest";
import { DEFAULT_MIN, metaHref, parseMetaState } from "./url-state";

describe("parseMetaState", () => {
  it("sem filtro na URL fica no padrão", () => {
    expect(parseMetaState({})).toEqual({ role: "all", period: "patch", min: DEFAULT_MIN, q: "", faixa: null });
  });

  it("lê função, período, amostra e busca", () => {
    expect(parseMetaState({ position: "2", period: "recent", min: "1000", q: "invoker" })).toEqual({
      role: "2",
      period: "recent",
      min: 1000,
      q: "invoker",
      faixa: null,
    });
  });

  it("valor fora da lista volta ao padrão e a busca longa é cortada", () => {
    const state = parseMetaState({ position: "6", period: "ontem", min: "750", q: "x".repeat(80), versao: "b" });
    expect(state).toEqual({ role: "all", period: "patch", min: DEFAULT_MIN, q: "x".repeat(40), faixa: null });
  });

  it("lê a faixa; faixa fora da lista fica sem faixa (vale a padrão de quem vê)", () => {
    expect(parseMetaState({ faixa: "la" }).faixa).toBe("la");
    expect(parseMetaState({ faixa: "mitico" }).faixa).toBeNull();
  });

  it("parâmetro repetido usa o primeiro", () => {
    expect(parseMetaState({ position: ["3", "4"] }).role).toBe("3");
  });
});

describe("metaHref", () => {
  const base = parseMetaState({});

  it("o padrão é o /meta sem nada na URL", () => {
    expect(metaHref(base, {})).toBe("/meta");
  });

  it("leva só o que difere do padrão, mantendo o resto", () => {
    const mid = metaHref(base, { role: "2" });
    expect(mid).toBe("/meta?position=2");
    expect(metaHref(parseMetaState({ position: "2", q: "puck" }), { period: "previous", min: 100 })).toBe(
      "/meta?position=2&period=previous&min=100&q=puck"
    );
  });

  it("a faixa escolhida vai junto em todo link; sem escolha, fica a padrão de quem vê", () => {
    expect(metaHref(parseMetaState({ faixa: "la" }), { role: "2" })).toBe("/meta?position=2&faixa=la");
    expect(metaHref(base, { role: "2" })).toBe("/meta?position=2");
  });

  it("escolher o Imortal vai na URL: quem está logado em outra faixa consegue ver o Imortal", () => {
    expect(metaHref(base, { faixa: "imm" })).toBe("/meta?faixa=imm");
  });
});
