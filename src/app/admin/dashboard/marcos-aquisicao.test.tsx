import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminDashboardPage from "./page";
import { lerMarcosAquisicao } from "@/lib/admin/painel/aquisicao";
import { resolverPeriodo } from "@/lib/admin/painel/periodo";

const h = vi.hoisted(() => ({ guard: vi.fn(), from: vi.fn(), flags: vi.fn(), painel: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-page", () => ({ requireAdminPage: h.guard }));
vi.mock("@/lib/queries/feature-flags", () => ({ getFeatureFlags: h.flags }));
vi.mock("@/lib/admin/painel/dados", () => ({ lerPainel: h.painel, lerFilaCompetitiva: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: h.from }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/queries/identities", () => ({ getIdentityMap: async () => new Map() }));
vi.mock("@/lib/admin/painel/pendencias", () => ({ pendenciasDe: () => [] }));
vi.mock("./secoes-vendas", () => ({ Compradores: () => null, Funil: () => null, PorServico: () => null, Receita: () => null }));
vi.mock("./secoes-operacao", () => ({
  ComunidadeBloco: () => null, FilaCompetitiva: () => null, FilaDaParty: () => null, Lives: () => null, ParaResolver: () => null,
}));
vi.mock("./feature-flags-panel", () => ({ FeatureFlagsPanel: () => null }));

const queries: Array<{ select: ReturnType<typeof vi.fn>; eq: ReturnType<typeof vi.fn>; gte: ReturnType<typeof vi.fn>; lt: ReturnType<typeof vi.fn> }> = [];

describe("marcos do Battle Pass no admin", () => {
  beforeEach(() => {
    queries.length = 0;
    h.guard.mockReset().mockResolvedValue("admin-ficticio");
    h.flags.mockReset().mockResolvedValue({ fila_competitiva: false });
    h.painel.mockReset().mockResolvedValue({ vendas: { top_compradores: [] }, operacao: {}, comunidade: {} });
    h.from.mockReset().mockImplementation(() => {
      const fake = queries.length;
      const q = { select: vi.fn(), eq: vi.fn(), gte: vi.fn(), lt: vi.fn() };
      for (const f of [q.select, q.eq, q.gte]) f.mockReturnValue(q);
      q.lt.mockResolvedValue({ count: [2, 1, 0, null][fake], error: fake === 3 ? { message: "privado" } : null });
      queries.push(q);
      return q;
    });
  });

  it("nega antes de ler qualquer métrica", async () => {
    h.guard.mockRejectedValue(new Error("negado"));
    await expect(AdminDashboardPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("negado");
    expect(h.flags).not.toHaveBeenCalled();
    expect(h.painel).not.toHaveBeenCalled();
    expect(h.from).not.toHaveBeenCalled();
  });

  it("pede só contagens, com data, categoria fixa e teste separados", async () => {
    const periodo = resolverPeriodo("7d", new Date("2026-12-14T05:30:00Z"));
    const marcos = await lerMarcosAquisicao(periodo, true);
    const caminhos = ["/meta", "/minhas-partidas", "/minhas-partidas/relatorio-aberto", "/planos"];
    expect(h.from.mock.calls).toEqual(caminhos.map(() => ["site_pageviews"]));
    queries.forEach((query, i) => {
      expect(query.select).toHaveBeenCalledWith("path", { count: "exact", head: true });
      expect(query.eq.mock.calls).toEqual([["path", caminhos[i]], ["is_test", true]]);
      expect(query.gte).toHaveBeenCalledWith("created_at", "2026-12-08T03:00:00.000Z");
      expect(query.lt).toHaveBeenCalledWith("created_at", "2026-12-14T05:30:00.000Z");
    });
    expect(marcos.map((m) => m.sessoes)).toEqual([2, 1, 0, null]);
  });

  it("mostra marcos expansíveis, preserva zero e não apresenta indisponibilidade como resultado", async () => {
    const pagina = await AdminDashboardPage({ searchParams: Promise.resolve({}) });
    const html = renderToStaticMarkup(<NextIntlClientProvider locale="pt-BR" timeZone="America/Sao_Paulo">{pagina}</NextIntlClientProvider>);
    expect(html).toContain("Caminho até o Battle Pass");
    expect(html.match(/<summary\b/g)).toHaveLength(4);
    expect(html).toContain("1 sessão");
    expect(html).toContain("0 sessões");
    expect(html).toContain("Indisponível");
    expect(html).not.toContain("privado");
    expect(html).toContain("Contagens independentes");
    expect(html).toContain('href="/admin/battlepass"');
  });
});
