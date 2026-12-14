import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminBattlepassPage from "./page";

const h = vi.hoisted(() => ({ guard: vi.fn(), from: vi.fn(), loja: vi.fn(), count: 0 }));
vi.mock("@/lib/auth/admin-page", () => ({ requireAdminPage: h.guard }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: h.from }) }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: h.loja }) }));
vi.mock("@/lib/queries/identities", () => ({ getIdentityMap: async () => new Map() }));
vi.mock("@/components/ui/avatar", () => ({ UserAvatar: () => null }));
vi.mock("@/components/profile/user-hover-card", () => ({ UserHoverCard: () => null }));

describe("meta do Battlepass no painel administrativo", () => {
  beforeEach(() => {
    h.guard.mockReset().mockResolvedValue(undefined);
    h.count = 0;
    h.from.mockReset().mockImplementation(() => {
      const q = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), limit: vi.fn(), returns: async () => ({ data: [], error: null, count: 0 }) };
      for (const fn of [q.select, q.eq, q.order, q.limit]) fn.mockReturnValue(q);
      return q;
    });
    h.loja.mockReset().mockImplementation(() => {
      const q = { select: vi.fn(), eq: vi.fn(), in: vi.fn(), gt: vi.fn(), or: vi.fn(), order: vi.fn(), limit: vi.fn(), returns: async () => ({ data: [], error: null, count: h.count }) };
      for (const fn of [q.select, q.eq, q.in, q.gt, q.or, q.order, q.limit]) fn.mockReturnValue(q);
      return q;
    });
  });

  it("não consulta o banco se o acesso ao admin for negado", async () => {
    h.guard.mockRejectedValue(new Error("negado"));
    await expect(AdminBattlepassPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("negado");
    expect(h.from).not.toHaveBeenCalled();
    expect(h.loja).not.toHaveBeenCalled();
  });

  it("renderiza a meta de produção, sem confundir média mensal com recibos do mês", async () => {
    const html = renderToStaticMarkup(await AdminBattlepassPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Meta de recorrência do Battlepass");
    expect(html).toContain("0 com pagamento vigente");
    expect(html).toContain("Recebido neste mês");
    expect(html).toContain('max="100000"');
    expect(h.loja.mock.calls).toEqual([["subscriptions"], ["subscription_payments"]]);
  });

  it("não exibe progresso se a leitura estiver incompleta nem inclui dados de teste", async () => {
    h.count = 1;
    const missing = renderToStaticMarkup(await AdminBattlepassPage({ searchParams: Promise.resolve({}) }));
    expect(missing).toContain("Não foi possível apurar a recorrência");
    expect(missing).not.toContain("<progress");
    h.loja.mockClear();
    const fixture = renderToStaticMarkup(await AdminBattlepassPage({ searchParams: Promise.resolve({ testes: "1" }) }));
    expect(fixture).not.toContain("Meta de recorrência do Battlepass");
    expect(h.loja).not.toHaveBeenCalled();
  });
});
