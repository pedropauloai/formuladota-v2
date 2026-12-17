import { expect, it, vi } from "vitest";
import { SITE_URL } from "@/lib/seo";
import { generateMetadata } from "./page";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";

const locale = vi.hoisted(() => ({ current: "pt" as "pt" | "en" | "es" }));
const messages = { pt, en, es };

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: "metaDemoTitle" | "metaDemoDescription") => messages[locale.current].minhasPartidas[key],
}));
vi.mock("@/lib/supabase/server", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/analise/pagina-server", () => ({ acessoDe: vi.fn() }));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: vi.fn() }));
vi.mock("@/components/v2", () => ({ v2Page: "" }));
vi.mock("@/components/minhas-partidas/explicacao", () => ({ ExplicacaoMinhasPartidas: vi.fn() }));

it("declara a URL da demonstração em vez da home na prévia pública", async () => {
  const metadata = await generateMetadata();
  expect(metadata.title).toBe("Relatório grátis de Dota 2 · FORMULADOTA");
  expect(metadata.alternates?.canonical).toBe("/minhas-partidas");
  expect(metadata.openGraph?.url).toBe(SITE_URL + "/minhas-partidas");
  expect(metadata.openGraph?.description).toContain("sua última ranked pública");
});

it("não anuncia variantes de idioma que não têm URL própria", async () => {
  const metadata = await generateMetadata();
  expect(metadata.alternates).toEqual({ canonical: "/minhas-partidas" });
});

it.each([
  { id: "pt", titulo: "Relatório grátis de Dota 2", amostra: "exemplo real" },
  { id: "en", titulo: "Free Dota 2 match report", amostra: "real League match breakdown" },
  { id: "es", titulo: "Informe gratis de Dota 2", amostra: "análisis real" },
] as const)("anuncia o exemplo e o benefício real nos metadados de $id", async ({ id, titulo, amostra }) => {
  locale.current = id;
  const metadata = await generateMetadata();
  expect(metadata.openGraph?.title).toBe(titulo + " · FORMULADOTA");
  expect(metadata.openGraph?.description).toContain(amostra);
  expect(metadata.openGraph?.description).toContain("Nyx Assassin");
  expect(metadata.twitter).toMatchObject({ title: metadata.openGraph?.title, description: metadata.description });
  expect(metadata.alternates).toEqual({ canonical: "/minhas-partidas" });
});
