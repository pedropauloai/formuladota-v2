import { beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";
import { SITE_URL } from "@/lib/seo";

const h = vi.hoisted(() => ({ flags: vi.fn() }));
vi.mock("@/lib/queries/feature-flags", () => ({ getFeatureFlags: h.flags }));
vi.mock("@/lib/loja/catalog", () => ({ getActiveProducts: async () => [] }));

describe("sitemap da demonstração pública do relatório", () => {
  beforeEach(() => { h.flags.mockReset(); });

  it("anuncia só a página pública quando a função está ativa", async () => {
    h.flags.mockResolvedValue({ fila_competitiva: true, minhas_partidas: true });
    const routes = await sitemap();
    const mine = routes.filter(({ url }) => new URL(url).pathname.startsWith("/minhas-partidas"));
    expect(mine.map(({ url }) => url)).toEqual([SITE_URL + "/minhas-partidas"]);
    expect(routes.some(({ url }) => new URL(url).pathname === "/me")).toBe(false);
    expect(mine.at(0)?.alternates?.languages?.["pt-BR"]).toBe(SITE_URL + "/minhas-partidas");
  });

  it("omite a demonstração quando a função está desativada sem remover o Meta", async () => {
    h.flags.mockResolvedValue({ fila_competitiva: true, minhas_partidas: false });
    const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
    expect(paths).not.toContain("/minhas-partidas");
    expect(paths).toContain("/meta/tinker");
  });
});
