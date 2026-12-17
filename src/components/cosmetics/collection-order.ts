import type { CosmeticRarity, CosmeticSlot } from "@/lib/cosmetics";

export const COLLECTION_RARITIES = ["comum", "raro", "epico", "lendario", "imortal"] as const;
const SLOT_ORDER: readonly CosmeticSlot[] = [
  "frame", "profile_theme", "badge", "name_effect", "ring", "smoke",
  "notification_sound", "chat_reaction",
];

export function collectionBands<T extends { rarity: CosmeticRarity }>(items: readonly T[], filter?: CosmeticRarity) {
  const bands = (filter ? [filter] : COLLECTION_RARITIES).map(rarity => ({
    rarity,
    items: items.filter(item => item.rarity === rarity),
  }));
  return bands.filter(band => band.items.length > 0);
}

export function collectionGroups<T extends { rarity: CosmeticRarity }>(
  groups: readonly { slot: CosmeticSlot; items: readonly T[] }[],
  selected?: CosmeticSlot,
  rarity?: CosmeticRarity,
) {
  return groups.filter(group => group.items.length > 0 && (!selected || group.slot === selected))
    .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot))
    .map(group => ({ slot: group.slot, bands: collectionBands(group.items, selected ? rarity : undefined) }));
}
