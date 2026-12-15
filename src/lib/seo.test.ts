import { describe, expect, it } from "vitest";
import { localizedPagePreview, pagePreview, SITE_URL } from "./seo";

describe("prévia de Planos com rota pública por idioma", () => {
  it.each([
    ["pt", "/planos"],
    ["en", "/plans"],
    ["es", "/planes"],
  ])("declara a página %s como canônica de si mesma", (locale, path) => {
    const meta = localizedPagePreview({ title: "Planos", path: "/planos" }, locale);
    expect(meta.alternates).toEqual({
      canonical: path,
      languages: {
        "pt-BR": SITE_URL + "/planos",
        en: SITE_URL + "/plans",
        es: SITE_URL + "/planes",
        "x-default": SITE_URL + "/plans",
      },
    });
    expect(meta.openGraph).toMatchObject({ url: SITE_URL + path });
  });

  it("não altera metadados de páginas que compartilham o mesmo endereço", () => {
    const meta = pagePreview({ title: "Minhas partidas", path: "/minhas-partidas" });
    expect(meta.alternates).toEqual({ canonical: "/minhas-partidas" });
  });
});
