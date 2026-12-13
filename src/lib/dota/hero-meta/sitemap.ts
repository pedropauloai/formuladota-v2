import { heroById, heroSlug } from "./url-state";

type RoleRows = ReadonlyArray<ReadonlyArray<{ id: number; picks: number }>>;

/** Uma URL canônica por herói, sem emitir fichas com amostra insuficiente. */
export function metaHeroSitemapPaths(byPosition: RoleRows = []): string[] {
  const paths = new Set<string>();
  for (const role of byPosition) {
    for (const row of role) {
      if (row.picks < 2) continue;
      const hero = heroById(row.id);
      if (hero) paths.add(`/meta/${heroSlug(hero.name_en)}`);
    }
  }
  return [...paths].sort();
}
