import { describe, expect, it } from "vitest";
import catalogue from "@/data/dota-heroes.json";
import { heroBySlug,heroSlug } from "./url-state";
import { metaHeroSitemapPaths } from "./sitemap";

describe("sitemap das fichas do Meta", () => {
  it("inclui cada ficha pública por seu slug canônico e sem parâmetros", () => {
    const paths=metaHeroSitemapPaths();
    expect(paths).toHaveLength(catalogue.length);
    expect(new Set(paths).size).toBe(catalogue.length);
    for(const hero of catalogue){
      const slug=heroSlug(hero.name_en);
      expect(paths).toContain(`/meta/${slug}`);
      expect(heroBySlug(slug)?.id).toBe(hero.id);
    }
    expect(paths.every(path=>path.startsWith("/meta/") && /^[a-z0-9-]+$/.test(path.slice(6)))).toBe(true);
  });
});
