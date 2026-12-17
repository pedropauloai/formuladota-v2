import { beforeEach, describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ShardsPage from "./page";

const fake = vi.hoisted(() => ({
  loja: vi.fn(), usuario: vi.fn(), leitura: vi.fn(), venda: vi.fn(),
}));
vi.mock("@/lib/loja/shards/flag", () => ({ lojaShardsOn: fake.loja }));
vi.mock("@/lib/battlepass/flag", () => ({ battlepassVendaOn: fake.venda }));
vi.mock("@/lib/supabase/server", () => ({ getCurrentUser: fake.usuario }));
vi.mock("@/lib/loja/shards/pagina", () => ({ lerLojaDeShards: fake.leitura }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));
vi.mock("next-intl/server", () => ({ getTranslations: () => (key: string) => key }));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: ({ children }: { children: unknown }) => children }));
vi.mock("@/components/shards/shards-loja", () => ({
  ShardsLoja: ({ battlepassAVenda }: { battlepassAVenda: boolean }) => battlepassAVenda ? "loja-e-passe" : "so-loja",
}));
vi.mock("@/components/v2", () => ({ v2Page: "", textLink: "" }));
vi.mock("@/i18n/navigation", () => ({ Link: "a" }));

beforeEach(() => {
  vi.clearAllMocks();
  fake.loja.mockResolvedValue(true);
  fake.usuario.mockResolvedValue(null);
  fake.leitura.mockResolvedValue({ pacotes: [] });
  fake.venda.mockResolvedValue(false);
});

describe("entrada da loja /planos/shards", () => {
  it("com a chave desligada, nem consulta catálogo ou sessão", async () => {
    fake.loja.mockResolvedValue(false);
    await expect(ShardsPage()).rejects.toThrow("404");
    expect(fake.leitura).not.toHaveBeenCalled();
    expect(fake.usuario).not.toHaveBeenCalled();
  });
  it("visitante pode ver os pacotes mesmo com o Battlepass fora de venda", async () => {
    expect(renderToStaticMarkup(await ShardsPage())).toContain("so-loja");
    expect(fake.leitura).toHaveBeenCalledWith(null);
  });
  it("usa apenas a identidade da sessão para ler o saldo", async () => {
    fake.usuario.mockResolvedValue({ id: "sessao-fixture" });
    fake.venda.mockResolvedValue(true);
    expect(renderToStaticMarkup(await ShardsPage())).toContain("loja-e-passe");
    expect(fake.leitura).toHaveBeenCalledWith("sessao-fixture");
  });
  it("falha no catálogo não inventa opções ou vaza o erro", async () => {
    fake.leitura.mockRejectedValue(new Error("falha-interna"));
    const html = renderToStaticMarkup(await ShardsPage());
    expect(html).toContain("storeUnavailable");
    expect(html).not.toContain("falha-interna");
    expect(html).not.toContain("so-loja");
  });
});
