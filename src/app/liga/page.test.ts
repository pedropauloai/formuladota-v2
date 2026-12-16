import { createElement, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";

const state = vi.hoisted(() => ({ locale: "pt" as "pt" | "en" | "es" }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => createTranslator({ locale: state.locale, messages: { pt, en, es }[state.locale].liga }),
}));
vi.mock("@/lib/enquete/server", () => { throw Error("A Liga não deve consultar a enquete"); });
vi.mock("@/components/liga/enquete-liga-provider", () => { throw Error("A Liga não deve carregar a votação"); });
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: vi.fn() }));
vi.mock("@/components/v2", () => ({ Panel: "div", Embers: () => null, HexBadge: "div", v2Page: "", panel: () => "", plate: () => "" }));
vi.mock("@/components/liga/tela", () => ({ Tela: () => null }));
vi.mock("@/components/liga/liga-passos", () => ({ LigaPassos: () => null }));
vi.mock("@/components/liga/liga-balanceamento", () => ({ LigaBalanceamento: () => null }));
vi.mock("@/components/liga/liga-mmr", () => ({ LigaMmr: () => null }));
vi.mock("@/components/liga/liga-conduta", () => ({ LigaConduta: () => null }));
vi.mock("@/components/liga/liga-placar", () => ({ LigaPlacar: () => null }));

import LigaPage from "./page";
import { LigaHero } from "@/components/liga/liga-hero";
import { LigaPerguntas } from "@/components/liga/liga-fechamento";

describe("vitrine pública da Liga", () => {
  it("renderiza a estrutura da página sem montar o contexto da enquete", () => {
    expect(isValidElement(LigaPage())).toBe(true);
  });

  it.each([
    ["pt", "Fila pausada", "Simular busca por função"],
    ["en", "Queue paused", "Try the role queue demo"],
    ["es", "Cola en pausa", "Simular la búsqueda por rol"],
  ] as const)("exibe pausa e demonstração em %s, sem campanha antiga", async (locale, status, cta) => {
    state.locale = locale;
    const html = renderToStaticMarkup(createElement("div", null, await LigaHero(), await LigaPerguntas()));
    expect(html).toContain(status);
    expect(html).toContain(cta);
    expect(html).toContain('href="#liga-simulador"');
    expect(html).not.toMatch(/\b24\s*(?:horas|hours)|\b50\s*(?:votos|yes)|\benquete\b|\bpoll\b|\bencuesta\b/i);
  });
});
