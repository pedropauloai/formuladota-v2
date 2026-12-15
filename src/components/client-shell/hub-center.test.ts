import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { signInWithDiscordReturning } from "@/app/login/actions";
import { HubCenter, type HubCenterProps } from "./hub-center";

vi.mock("next-intl", () => ({
  useLocale: () => "pt",
  useTranslations: () => (key: keyof typeof pt.capa) => pt.capa[key],
}));

// Fluxo real da ação do login, com saída simulada: nenhum pedido de rede ou conta.
const { oauth } = vi.hoisted(() => ({
  oauth: vi.fn(async () => ({ data: { url: "https://discord.invalid/authorize" }, error: null })),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signInWithOAuth: oauth } }),
}));
vi.mock("@/lib/env", () => ({ publicEnv: { NEXT_PUBLIC_SITE_URL: "https://capa.invalid" } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(url); },
}));

const standard: HubCenterProps = {
  isVisitor: true,
  showLiga: false,
  showRelatorio: true,
  showLoja: true,
  showBattlepass: true,
  showRankedComPro: false,
};

function render(overrides: Partial<HubCenterProps> = {}) {
  return renderToStaticMarkup(createElement(HubCenter, { ...standard, ...overrides }));
}

function ordem(html: string) {
  return [...html.matchAll(/data-home-portal="([^"]+)"/g)].map((match) => match[1]);
}

describe("capa Jogar, Evoluir e Personalizar", () => {
  it("prioriza o relatório e mantém a prévia da liga com o find em pausa", () => {
    const html = render();
    expect(ordem(html)).toEqual(["evoluir", "jogar", "personalizar"]);
    expect(html).toContain(pt.capa.playPaused);
    expect(html).toContain(pt.capa.reportTry);
    expect(html).toContain(pt.capa.playPreview);
    expect(html).toContain('href="/liga"');
    expect(html.match(/data-home-primary=""/g)).toHaveLength(1);
    expect(html).toMatch(/<a[^>]+data-home-primary=""[^>]+href="\/minhas-partidas"/);
    expect(html).not.toContain("utm_source=");
    expect(html).not.toContain('href="/queue"');
  });

  it("com a chave da liga, explica as regras sem anunciar bot disponível ou iniciar a busca", () => {
    const html = render({ showLiga: true });
    expect(ordem(html)).toEqual(["jogar", "evoluir", "personalizar"]);
    expect(html).toContain(pt.capa.playRules);
    expect(html).toContain(pt.capa.playRulesBody);
    expect(html).not.toMatch(/Jogar Dota|fila aberta|bot (?:online|pronto)|buscar agora/i);
    expect(html).not.toContain('href="/queue"');
    expect(html).toContain('href="/liga"');
    expect(html).not.toContain(pt.capa.playPaused);
    expect(html).not.toContain("data-home-primary");
    expect(html).not.toContain('href="/mmr"');
    expect(html).toContain('href="/minhas-partidas"');
  });

  it("com Minhas partidas desligada, oferece Meta, sem mandar para uma página desligada", () => {
    const html = render({ showRelatorio: false });
    expect(html).toContain('href="/meta"');
    expect(html).not.toContain('href="/minhas-partidas"');
    expect(html).not.toContain(pt.capa.reportTry);
  });

  it("mantém a party e a assinatura como ofertas independentes, respeitando suas chaves", () => {
    const html = render({ isVisitor: false, showRankedComPro: true });
    expect(html).toContain('href="/fila"');
    expect(html).toContain('href="/ranked-com-pro"');
    expect(html).toContain('href="/planos"');
    expect(html).toContain(pt.capa.reportMatches);
    expect(html).toContain(pt.capa.styleAction);
    const desligadas = render({ showLoja: false, showBattlepass: false });
    expect(desligadas).not.toContain('href="/fila"');
    expect(desligadas).not.toContain('href="/planos"');
    expect(desligadas).toContain('name="next" value="/colecao"');
    expect(desligadas).toContain(pt.capa.styleSignIn);
  });

  it("leva o visitante à coleção depois do login, só no envio explícito", async () => {
    oauth.mockClear();
    const html = render();
    const form = html.match(/<form[^>]*>(.*?)<\/form>/s)?.[1] ?? "";
    expect(form).toContain(pt.capa.styleSignIn);
    expect(form).toContain('<button type="submit"');
    expect(html).not.toMatch(/href="\/(?:colecao|login)/);
    expect(oauth).not.toHaveBeenCalled();
    const data = new FormData();
    data.set("next", form.match(/name="next" value="([^"]+)"/)?.[1] ?? "");
    await expect(signInWithDiscordReturning(data)).rejects.toThrow("https://discord.invalid/authorize");
    expect(oauth).toHaveBeenCalledExactlyOnceWith({
      provider: "discord",
      options: expect.objectContaining({
        redirectTo: "https://capa.invalid/auth/callback?redirect_to=%2Fcolecao",
      }),
    });
  });

  it("abre a coleção de quem já entrou sem pedir Discord outra vez", () => {
    const html = render({ isVisitor: false });
    expect(html).toContain('href="/colecao"');
    expect(html).toContain(pt.capa.styleAction);
    expect(html).not.toContain("<form");
    expect(html).not.toContain(pt.capa.styleSignIn);
  });

  it("preserva as ações possíveis nas 64 combinações de visitante e chaves", () => {
    for (let mask = 0; mask < 64; mask++) {
      const flags = {
        isVisitor: Boolean(mask & 1), showLiga: Boolean(mask & 2),
        showRelatorio: Boolean(mask & 4), showLoja: Boolean(mask & 8),
        showBattlepass: Boolean(mask & 16), showRankedComPro: Boolean(mask & 32),
      };
      const html = render(flags);
      const report = flags.showRelatorio ? "/minhas-partidas" : "/meta";
      const links = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
      expect(links, JSON.stringify(flags)).toEqual([
        ...(flags.showLiga ? ["/liga", report] : [report, "/liga"]),
        ...(!flags.isVisitor ? ["/colecao"] : []),
        ...(flags.showBattlepass ? ["/planos"] : []),
        ...(flags.showLoja ? ["/fila"] : []),
        ...(!flags.isVisitor && flags.showRankedComPro ? ["/ranked-com-pro"] : []),
        "/metodologia",
      ]);
      expect(html.includes('name="next" value="/colecao"')).toBe(flags.isVisitor);
      expect(html.includes("data-home-primary")).toBe(!flags.showLiga);
    }
  });

  it("não força uma nova análise grátis a quem já está logado", () => {
    const html = render({ isVisitor: false });
    expect(html).toContain('href="/minhas-partidas"');
    expect(html).not.toContain(pt.capa.reportTry);
  });

  it("tem os mesmos rótulos de porta nas três línguas", () => {
    expect(Object.keys(en.capa)).toEqual(Object.keys(pt.capa));
    expect(Object.keys(es.capa)).toEqual(Object.keys(pt.capa));
    expect(pt.battlepass.freeQueueNote).toContain("grátis");
    expect(en.battlepass.freeQueueNote).toContain("free");
    expect(es.battlepass.freeQueueNote).toContain("gratis");
  });
});
