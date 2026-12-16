import { createElement, type ReactNode, type AnchorHTMLAttributes } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import PartidasPage, { generateMetadata } from "./page";
import { LigaFeed } from "./liga-feed";
import MmrExplainerPage from "../mmr/page";

const h = vi.hoisted(() => ({
  flags: vi.fn(),
  live: vi.fn(),
  history: vi.fn(),
}));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "pt",
  getTranslations: async (namespace: "matchesFeed" | "pgMisc" | "buscaPaginas") =>
    createTranslator({ locale: "pt", messages: pt, namespace }),
}));
vi.mock("@/lib/queries/feature-flags", () => ({ getFeatureFlags: h.flags }));
vi.mock("@/lib/queries/matches-feed", () => ({ getLiveMatches: h.live, getRecentMatches: h.history }));
vi.mock("@/lib/seo", () => ({ pagePreview: (options: object) => options }));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/i18n/navigation", () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => createElement("a", props),
}));
vi.mock("@/components/match/match-id-search", () => ({ MatchIdSearch: () => "BUSCAR_ID" }));
vi.mock("@/components/match/match-feed-cards", () => ({
  HistoryMatchCard: ({ match }: { match: { dotaMatchId: number } }) => "PLACAR_" + match.dotaMatchId,
  LiveMatchCard: () => "PARTIDA_AO_VIVO",
}));
vi.mock("@/components/ui/empty-state", () => ({ EmptyState: ({ title }: { title: string }) => title }));
vi.mock("@/components/ui/dota-rank-medal", () => ({ DotaRankMedal: () => null }));
vi.mock("./party-matches-section", () => ({ PartyMatchesSection: () => "ARQUIVO_PPA" }));
vi.mock("./overlay-card", () => ({ OverlayCard: () => "ANUNCIO" }));
vi.mock("next/image", () => ({ default: () => null }));

// O conteúdo de /partidas é um Server Component assíncrono. Renderiza o contêiner
// e o feed separadamente para verificar também a paginação e as consultas.
vi.mock("./liga-feed", async (importOriginal) => {
  const original = await importOriginal<typeof import("./liga-feed")>();
  return {
    ...original,
    LigaFeed: ({ page }: { page: number }) => "LIGA_" + page,
  };
});

async function tela(params: { page?: string; tipo?: string }) {
  return renderToStaticMarkup(await PartidasPage({ searchParams: Promise.resolve(params) }));
}

async function historico(page: number) {
  const feed = await vi.importActual<{ LigaFeed: typeof LigaFeed }>("./liga-feed");
  return renderToStaticMarkup(await feed.LigaFeed({ page }));
}

describe("consulta da Liga com a fila desligada", () => {
  beforeEach(() => {
    h.flags.mockReset().mockResolvedValue({ fila_competitiva: false, minhas_partidas: true });
    h.live.mockReset().mockResolvedValue([]);
    h.history.mockReset().mockResolvedValue([{ dotaMatchId: 123456 }]);
  });

  it("abre o histórico da Liga, sem promover a PT nem o overlay", async () => {
    const html = await tela({});
    expect((await generateMetadata()).title).toBe(pt.matchesFeed.metaTitle);
    expect(html).toContain("LIGA_1");
    expect(html).toContain('href="/partidas?tipo=party"');
    expect(html).not.toMatch(/ARQUIVO_PPA|ANUNCIO/);
    expect(await tela({ tipo: "invalido", page: "2" })).toContain("LIGA_2");
    const arquivo = await tela({ tipo: "party" });
    expect(arquivo).toContain("ARQUIVO_PPA");
    expect(arquivo).not.toContain("LIGA_1");
    expect(arquivo).toContain('href="/partidas"');
  });

  it("preserva o acesso ao relatório somente com a própria chave", async () => {
    expect(await tela({})).toContain('href="/minhas-partidas"');
    h.flags.mockResolvedValue({ fila_competitiva: false, minhas_partidas: false });
    expect(await tela({})).not.toContain('href="/minhas-partidas"');
  });

  it("mantém busca por ID, placares e paginação sem exibir uma live inventada", async () => {
    const html = await historico(1);
    expect(html).toContain("BUSCAR_ID");
    expect(html).toContain("PLACAR_123456");
    expect(html).not.toContain(pt.matchesFeed.liveEmpty);
    h.live.mockResolvedValue([{ dotaMatchId: 123457 }]);
    expect(await historico(1)).toContain("PARTIDA_AO_VIVO");
    h.live.mockClear();
    expect(await historico(2)).toContain('href="/partidas?page=1"');
    expect(h.live).not.toHaveBeenCalled();
    expect(h.history).toHaveBeenLastCalledWith(21, 20);
  });

  it("não promete página vazia quando há exatamente 20 partidas", async () => {
    const rows = Array.from({ length: 21 }, (_, i) => ({ dotaMatchId: 100000 + i }));
    h.history.mockResolvedValueOnce(rows.slice(0, 20)).mockResolvedValueOnce(rows);
    expect(await historico(1)).not.toContain("?page=2");
    const html = await historico(1);
    expect(html).toContain('href="/partidas?page=2"');
    expect(html).not.toContain("PLACAR_100020");
  });

  it("o guia leva apenas ao ranking, sem compra, convite ou busca de partida", async () => {
    const html = renderToStaticMarkup(await MmrExplainerPage());
    expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(["/ranking"]);
    expect(html).not.toMatch(/<form|<button|2 meses|2800 de MMR|FormulaDota/);
    expect(html).toContain("MMR da Valve");
  });
});
