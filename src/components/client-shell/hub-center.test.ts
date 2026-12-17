import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { signInWithDiscordReturning } from "@/app/login/actions";
import { HubCenter, type HubCenterProps } from "./hub-center";

const { locale } = vi.hoisted(() => ({ locale: { current: "pt" as "pt" | "en" | "es" } }));
vi.mock("next-intl", () => ({
  useLocale: () => locale.current,
  useTranslations: () => (key: keyof typeof pt.capa) => ({ pt, en, es }[locale.current]).capa[key],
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
  it("mantém o H1 e o slogan como texto e oferece wordmark responsivo só em português", () => {
    const html = render();
    expect(html).not.toContain("DOTA 2 EM PORTUGUÊS");
    expect(html).toMatch(/<h1[^>]*>.*Dota com compromisso.*<\/h1>/s);
    expect(html).toContain(pt.capa.subtitle);
    expect(html).toContain("<picture");
    expect(html).toMatch(/<img[^>]*alt=""/);
    expect(html).toContain("dota-com-compromisso-600.webp 600w");
    expect(html).toContain("dota-com-compromisso-1200.webp 1200w");
    expect(html).toContain('src="/brand/dota-com-compromisso-600.png"');
  });

  it.each(["en", "es"] as const)("preserva o H1 traduzido, sem arte de outro idioma (%s)", (language) => {
    locale.current = language;
    try {
      const html = render();
      expect(html).toMatch(/<h1[^>]*>.*Dota (with commitment|con compromiso).*<\/h1>/s);
      expect(html).not.toContain("dota-com-compromisso-600");
    } finally {
      locale.current = "pt";
    }
  });

  it("promove os atalhos a mini-cards, sem duplicar destino nem oferecer assinatura desligada", () => {
    const html = render();
    expect(html).toMatch(/<a[^>]*data-home-mini="battlepass"[^>]*href="\/planos"/);
    expect(html).toMatch(/<a[^>]*data-home-mini="methodology"[^>]*href="\/metodologia"/);
    expect(html.match(/href="\/planos"/g)).toHaveLength(1);
    expect(html.match(/href="\/metodologia"/g)).toHaveLength(1);
    const unavailable = render({ showBattlepass: false });
    expect(unavailable).not.toContain('data-home-mini="battlepass"');
    expect(unavailable).toContain('data-home-mini="methodology"');
  });

  it("exibe os cinco emblemas decorativos sem criar atalhos ou focos extras", () => {
    const html = render({ showLiga: true });
    const icons = [...html.matchAll(/<svg[^>]*data-home-emblem="([^"]+)"[^>]*>/g)];
    expect(icons.map((icon) => icon[1])).toEqual(["jogar", "evoluir", "personalizar", "battlepass", "methodology"]);
    for (const [icon] of icons) {
      expect(icon).toContain('aria-hidden="true"');
      expect(icon).toContain('focusable="false"');
    }
    expect(render({ showBattlepass: false })).not.toContain('data-home-emblem="battlepass"');
  });

  it("preserva o placar móvel depois dos minis e não repete História de partidas", () => {
    const html = render({
      mobileHistory: createElement("a", { href: "/partidas", "data-mobile-history": "liga" }, "Placar recente"),
    });
    expect(html.match(/href="\/partidas"/g)).toHaveLength(1);
    expect(html).not.toContain(pt.capa.historyAction);
    expect(html.indexOf('data-mobile-history="liga"')).toBeGreaterThan(html.indexOf("</nav>"));
  });

  it("prioriza o jogo, abrindo o menu mesmo quando a busca está em pausa", () => {
    const html = render();
    expect(ordem(html)).toEqual(["jogar", "evoluir", "personalizar"]);
    expect(html).toContain(pt.capa.playPaused);
    expect(html).toContain(pt.capa.reportTry);
    expect(html).toContain(pt.capa.playMenu);
    expect(html).toMatch(/<button[^>]+aria-haspopup="dialog"[^>]*>.*<\/button>/);
    expect(html).not.toContain('data-home-primary'); // O único CTA verde vive no dock.
    expect(html).toContain('href="/minhas-partidas"');
    expect(html).toContain('href="/partidas"');
    expect(html).toContain('href="/ranking"');
    expect(html).not.toContain("utm_source=");
    expect(html).not.toContain('href="/queue"');
  });

  it("com a chave da liga, explica as regras sem anunciar bot disponível ou iniciar a busca", () => {
    const html = render({ showLiga: true });
    expect(ordem(html)).toEqual(["jogar", "evoluir", "personalizar"]);
    expect(html).toContain(pt.capa.playMenu);
    expect(html).toContain(pt.capa.playRulesBody);
    expect(html).not.toMatch(/Jogar Dota|fila aberta|bot (?:online|pronto)|buscar agora/i);
    expect(html).not.toContain('href="/queue"');
    expect(html).not.toContain('href="/liga"');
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

  it("deixa a party no menu e respeita as chaves de PRO e assinatura", () => {
    const html = render({ isVisitor: false, showRankedComPro: true });
    expect(html).not.toContain('href="/fila"');
    expect(html).toContain('href="/ranked-com-pro"');
    expect(html).toContain('href="/planos"');
    expect(html).toContain(pt.capa.reportMatches);
    expect(html).toContain(pt.capa.styleAction);
    const desligadas = render({ showBattlepass: false });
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

  it("preserva as ações possíveis nas 32 combinações de visitante e chaves", () => {
    for (let mask = 0; mask < 32; mask++) {
      const flags = {
        isVisitor: Boolean(mask & 1), showLiga: Boolean(mask & 2),
        showRelatorio: Boolean(mask & 4),
        showBattlepass: Boolean(mask & 8), showRankedComPro: Boolean(mask & 16),
      };
      const html = render(flags);
      const report = flags.showRelatorio ? "/minhas-partidas" : "/meta";
      const links = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
      expect(links, JSON.stringify(flags)).toEqual([
        report,
        ...(!flags.isVisitor ? ["/colecao"] : []),
        ...(flags.showBattlepass ? ["/planos"] : []),
        "/metodologia",
        "/partidas", "/ranking",
        ...(!flags.isVisitor && flags.showRankedComPro ? ["/ranked-com-pro"] : []),
      ]);
      expect(html.includes('name="next" value="/colecao"')).toBe(flags.isVisitor);
      expect(html).not.toContain("data-home-primary");
      expect(ordem(html)[0]).toBe("jogar");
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
