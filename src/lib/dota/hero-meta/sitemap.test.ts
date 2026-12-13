import { describe, expect, it } from "vitest";
import { metaHeroSitemapPaths } from "./sitemap";

describe("sitemap das fichas do Meta", () => {
  it("usa uma URL canônica por herói com amostra confirmada, sem parâmetros ou IDs desconhecidos", () => {
    expect(metaHeroSitemapPaths([
      [{id:34,picks:8},{id:57,picks:1},{id:10000,picks:10}],
      [{id:34,picks:2},{id:57,picks:3}],
    ])).toEqual(["/meta/omniknight","/meta/tinker"]);
  });
  it("não lista heróis quando faltam partidas por função", () => {
    expect(metaHeroSitemapPaths()).toEqual([]);
    expect(metaHeroSitemapPaths([[{id:34,picks:1}],[{id:34,picks:1}]])).toEqual([]);
  });
});
