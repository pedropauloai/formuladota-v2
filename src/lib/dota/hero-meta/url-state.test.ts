import { describe, expect, it } from "vitest";
import { heroBySlug, heroHref, heroNeighbors, heroSlug, parseHeroState } from "./url-state";

describe("endereço da ficha do herói", () => {
  it("o nome em inglês vira o endereço, sem acento, apóstrofo nem espaço", () => {
    expect(heroSlug("Tinker")).toBe("tinker");
    expect(heroSlug("Anti-Mage")).toBe("anti-mage");
    expect(heroSlug("Nature's Prophet")).toBe("natures-prophet");
    expect(heroSlug("Queen of Pain")).toBe("queen-of-pain");
  });

  it("acha o herói pelo endereço, pelo nome interno antigo ou pelo id", () => {
    expect(heroBySlug("tinker")?.id).toBe(34);
    expect(heroBySlug("shadow-fiend")?.id).toBe(11);
    expect(heroBySlug("nevermore")?.id).toBe(11);
    expect(heroBySlug("34")?.id).toBe(34);
    expect(heroBySlug("nao-existe")).toBeNull();
  });
});

describe("estado da ficha na URL", () => {
  it("sem nada: função escolhida pela página, faixa de quem vê, aba Build", () => {
    expect(parseHeroState({})).toEqual({ position: null, faixa: null, tab: "build" });
  });

  it("lê função, faixa e aba; valor fora da lista volta ao padrão", () => {
    expect(parseHeroState({ position: "2", faixa: "la", aba: "confrontos" })).toEqual({ position: 2, faixa: "la", tab: "confrontos" });
    expect(parseHeroState({ position: "9", faixa: "x", aba: "loja" })).toEqual({ position: null, faixa: null, tab: "build" });
  });

  it("o link leva função e faixa sempre; a aba Build fica fora da URL", () => {
    const state = { position: 2, faixa: "di" as const, tab: "build" as const };
    expect(heroHref("tinker", state, {})).toBe("/meta/tinker?position=2&faixa=di");
    expect(heroHref("tinker", state, { tab: "partidas" })).toBe("/meta/tinker?position=2&faixa=di&aba=partidas");
    expect(heroHref("tinker", { position: null, faixa: null, tab: "build" }, {})).toBe("/meta/tinker");
  });
});

describe("link da lista para a ficha", () => {
  it("leva a faixa sempre e a função quando a lista é de uma função só", async () => {
    const { heroPageHref } = await import("./slug");
    expect(heroPageHref("Nature's Prophet", "la", "all")).toBe("/meta/natures-prophet?faixa=la");
    expect(heroPageHref("Tinker", "imm", "2")).toBe("/meta/tinker?position=2&faixa=imm");
  });
});

it("navega pelos nomes do catálogo, incluindo o retorno nas pontas", () => {
  expect(heroNeighbors(34)).toEqual({
    previous: { name: "Timbersaw", slug: "timbersaw" },
    next: { name: "Tiny", slug: "tiny" },
  });
  const first=heroBySlug("abaddon")!;
  const last=heroBySlug("zeus")!;
  expect(heroNeighbors(first.id)?.previous.slug).toBe("zeus");
  expect(heroNeighbors(last.id)?.next.slug).toBe("abaddon");
  expect(heroNeighbors(-1)).toBeNull();
});
