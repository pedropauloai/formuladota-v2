import { createElement, type AnchorHTMLAttributes } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import { plate } from "@/components/v2";
import pt from "../../../messages/pt.json";
import { PARTIDA_DO_PLACAR } from "./capturas";
import { LigaPlacar } from "./liga-placar";

vi.mock("next-intl/server", () => ({
  getLocale: async () => "pt-BR",
  getTranslations: async () => createTranslator({ locale: "pt-BR", messages: pt.liga }),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => createElement("a", props),
}));
vi.mock("./tela", () => ({ Tela: () => null }));

describe("placar no guia da liga", () => {
  it("mantém o atalho para o exemplo com rótulo inteiro, mesmo em coluna estreita", async () => {
    const html = renderToStaticMarkup(await LigaPlacar());
    const link = html.match(/<a\b[^>]*data-liga-abrir-placar[^>]*>.*?<\/a>/)?.[0];
    expect(link).toContain('href="/partida/historico/' + PARTIDA_DO_PLACAR.dotaMatchId + '"');
    expect(link).toContain(pt.liga.placarLink);
    expect(link).toContain("max-w-full");
    expect(link).toContain(plate({ kind: "ghost", block: true }));
  });
});
