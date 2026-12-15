import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { HubCenter, type HubCenterProps } from "./hub-center";

vi.mock("next-intl", () => ({
  useLocale: () => "pt",
  useTranslations: () => (key: keyof typeof pt.capa) => pt.capa[key],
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

  it("quando a busca é liberada, dá destaque à liga sem duplicar o botão Jogar Dota", () => {
    const html = render({ showLiga: true });
    expect(ordem(html)).toEqual(["jogar", "evoluir", "personalizar"]);
    expect(html).toContain(pt.capa.playRules);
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
    expect(desligadas).toContain('href="/colecao"');
    expect(desligadas).toContain(pt.capa.styleSignIn);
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
