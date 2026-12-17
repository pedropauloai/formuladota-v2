import type { CosmeticRarity } from "@/lib/cosmetics";

export const COLLECTION_RARITIES = ["comum", "raro", "epico", "lendario", "imortal"] as const;

export function collectionBands<T extends { rarity: CosmeticRarity }>(items: readonly T[], filter?: CosmeticRarity) {
  const bands = (filter ? [filter] : COLLECTION_RARITIES).map(rarity => ({
    rarity,
    items: items.filter(item => item.rarity === rarity),
  }));
  return bands.filter(band => band.items.length > 0);
}
