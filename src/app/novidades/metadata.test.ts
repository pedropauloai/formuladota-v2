import { expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { SITE_URL } from "@/lib/seo";
import { generateMetadata } from "./page";

const h = vi.hoisted(() => ({ locale: "pt" as "pt" | "en" | "es", entries: vi.fn() }));
const copy = { pt, en, es };

vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: "novidades") =>
    (key: "metaTitle" | "subtitle") => copy[h.locale][ns][key],
}));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: () => null }));
vi.mock("@/components/changelog/novidades-view", () => ({ NovidadesView: () => null }));
vi.mock("@/lib/queries/changelog", () => ({ getPublishedChangelog: h.entries }));

it.each(["pt", "en", "es"] as const)("Novidades anuncia a página e o conteúdo no idioma %s", async (locale) => {
  h.locale = locale;
  const t = copy[locale].novidades;
  const metadata = await generateMetadata();
  expect(metadata).toMatchObject({
    title: t.metaTitle,
    description: t.subtitle,
    alternates: { canonical: "/novidades" },
    openGraph: { title: t.metaTitle, description: t.subtitle, url: SITE_URL + "/novidades" },
    twitter: { title: t.metaTitle, description: t.subtitle },
  });
  // Há uma só URL: anunciar o mesmo endereço em cada idioma não cria variantes.
  expect(metadata.alternates?.languages).toBeUndefined();
  expect(h.entries).not.toHaveBeenCalled();
});
