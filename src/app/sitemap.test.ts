import { beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "./sitemap";
import { SITE_URL } from "@/lib/seo";

const h = vi.hoisted(() => ({ flags: vi.fn(), produtos: vi.fn() }));
vi.mock("@/lib/queries/feature-flags", () => ({ getFeatureFlags: h.flags }));
vi.mock("@/lib/loja/catalog", () => ({ getActiveProducts: h.produtos }));

beforeEach(() => {
  h.flags.mockReset();
  h.produtos.mockReset().mockResolvedValue([]);
});

describe("sitemap da demonstração pública do relatório", () => {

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

describe("sitemap da loja e as demais páginas públicas", () => {
  it("omite a loja fechada e não consulta o catálogo", async () => {
    h.flags.mockResolvedValue({ loja: false, fila_competitiva: true, minhas_partidas: true });
    h.produtos.mockRejectedValue(new Error("catálogo não deve ser acessado"));
    const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
    expect(paths).not.toContain("/loja");
    expect(paths.some((path) => path.startsWith("/loja/"))).toBe(false);
    expect(paths).not.toContain("/fila");
    expect(h.produtos).not.toHaveBeenCalled();
    expect(paths).toEqual(expect.arrayContaining(["/planos", "/ranking", "/torneios", "/times", "/minhas-partidas", "/meta/tinker"]));
  });

  it("inclui a loja aberta, os produtos ativos e o destino da party, sem religar a liga", async () => {
    h.flags.mockResolvedValue({ loja: true, fila_competitiva: false, minhas_partidas: false });
    h.produtos.mockResolvedValue([
      { slug: "produto-ficticio", liveSeat: null },
      { slug: "party-ficticia", liveSeat: "party" },
    ]);
    const routes = await sitemap();
    const paths = routes.map(({ url }) => new URL(url).pathname);
    expect(paths).toEqual(expect.arrayContaining(["/loja", "/loja/produto-ficticio", "/fila", "/liga", "/partidas", "/ranking", "/mmr", "/planos", "/meta/tinker"]));
    for (const path of ["/loja/party-ficticia", "/torneios", "/times", "/minhas-partidas"]) {
      expect(paths).not.toContain(path);
    }
    const loja = routes.find(({ url }) => url === SITE_URL + "/loja");
    expect(loja?.priority).toBe(0.9);
    expect(loja?.alternates?.languages?.["pt-BR"]).toBe(SITE_URL + "/loja");
    expect(h.produtos).toHaveBeenCalledTimes(1);
  });

  it("mantém as rotas públicas quando a loja está aberta mas o catálogo não responde", async () => {
    h.flags.mockResolvedValue({ loja: true, fila_competitiva: false, minhas_partidas: false });
    h.produtos.mockRejectedValue(new Error("catálogo indisponível"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
      expect(paths).toEqual(expect.arrayContaining(["/loja", "/planos", "/meta/tinker"]));
      expect(paths).not.toContain("/fila");
      expect(h.produtos).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });

  it("mantém a vitrine aberta no sitemap mesmo sem produtos publicados", async () => {
    h.flags.mockResolvedValue({ loja: true, fila_competitiva: false, minhas_partidas: false });
    const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
    expect(paths).toContain("/loja");
    expect(paths).not.toContain("/fila");
  });
});


describe("variantes com URL canônica própria", () => {
  it("anuncia cada idioma de Planos com o mesmo conjunto recíproco", async () => {
    h.flags.mockResolvedValue({ loja: true, fila_competitiva: true, minhas_partidas: true });
    const routes = await sitemap();
    const urls = ["/planos", "/plans", "/planes"].map((path) => SITE_URL + path);
    const plans = routes.filter(({ url }) => urls.includes(url));
    expect(plans.map(({ url }) => url)).toEqual(urls);
    for (const page of plans) {
      expect(page.priority).toBe(0.8);
      expect(page.alternates?.languages).toEqual({
        "pt-BR": urls[0], en: urls[1], es: urls[2], "x-default": urls[1],
      });
    }
  });

  it("não anuncia slugs sem canônico próprio nem expande o Meta", async () => {
    h.flags.mockResolvedValue({ loja: true, fila_competitiva: true, minhas_partidas: true });
    const routes = await sitemap();
    const urls = routes.map(({ url }) => url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const [primary, ...aliases] of [
      ["/metodologia", "/methodology"],
      ["/partidas", "/matches"],
      ["/codigo-de-conduta", "/code-of-conduct", "/codigo-de-conducta"],
      ["/privacidade", "/privacy", "/privacidad"],
    ]) {
      expect(routes.find(({ url }) => url === SITE_URL + primary)).toMatchObject({ url: SITE_URL + primary });
      expect(routes.find(({ url }) => url === SITE_URL + primary)?.alternates).toBeUndefined();
      for (const alias of aliases) {
        expect(urls).not.toContain(SITE_URL + alias);
        expect(routes.some(({ alternates }) =>
          Object.values(alternates?.languages ?? {}).includes(SITE_URL + alias))).toBe(false);
      }
    }
    expect(urls.filter((url) => url.startsWith(SITE_URL + "/meta/"))).toHaveLength(128);
  });
});
