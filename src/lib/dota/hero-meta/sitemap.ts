import catalogue from "@/data/dota-heroes.json";
import { heroSlug } from "./slug";

/** Cada ficha tem conteúdo próprio do herói, mesmo quando a amostra 7k+ ainda está crescendo. */
export function metaHeroSitemapPaths(): string[] {
  return [...new Set(catalogue.map(({name_en})=>`/meta/${heroSlug(name_en)}`))].sort();
}
