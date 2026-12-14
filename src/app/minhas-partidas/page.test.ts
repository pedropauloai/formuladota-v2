import { expect, it, vi } from "vitest";
import { SITE_URL } from "@/lib/seo";
import { generateMetadata } from "./page";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => ({ metaTitle: "Minhas partidas", metaDescription: "Veja seu primeiro relatório." })[key],
}));
vi.mock("@/lib/supabase/server", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/analise/pagina-server", () => ({ acessoDe: vi.fn() }));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: vi.fn() }));
vi.mock("@/components/v2", () => ({ v2Page: "" }));
vi.mock("@/components/minhas-partidas/explicacao", () => ({ ExplicacaoMinhasPartidas: vi.fn() }));

it("declara a URL da demonstração em vez da home na prévia pública", async () => {
  const metadata = await generateMetadata();
  expect(metadata.title).toBe("Minhas partidas");
  expect(metadata.alternates?.canonical).toBe("/minhas-partidas");
  expect(metadata.openGraph?.url).toBe(SITE_URL + "/minhas-partidas");
  expect(metadata.openGraph?.description).toBe("Veja seu primeiro relatório.");
});

it("não anuncia variantes de idioma que não têm URL própria", async () => {
  const metadata = await generateMetadata();
  expect(metadata.alternates).toEqual({ canonical: "/minhas-partidas" });
});
