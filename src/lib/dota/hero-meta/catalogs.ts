// Leitura dos catálogos estáticos que a ficha do herói usa (src/data, regerados a cada patch). Lógica pura.

import heroAbilitiesCatalog from "@/data/dota-hero-abilities.json";
import itemsCatalog from "@/data/dota-items.json";

export interface HeroTalent {
  id: number;
  /** 10, 15, 20 ou 25. */
  level: number;
}

export interface HeroAbilitySet {
  /** Ids das habilidades, na ordem do jogo (a inata e as do Cetro e do Fragmento entram). */
  abilities: number[];
  talents: HeroTalent[];
}

interface RawEntry {
  abilities: number[];
  talents: number[][];
}

interface CatalogItem {
  name: string;
  dname: string;
  img: string;
  cost: number;
}

const HERO_ABILITIES = heroAbilitiesCatalog as Record<string, RawEntry>;
const ITEMS = itemsCatalog as Record<string, CatalogItem>;

export function heroAbilities(heroId: number): HeroAbilitySet | null {
  const entry = HERO_ABILITIES[String(heroId)];
  if (!entry) return null;
  const talents = entry.talents.flatMap(([id, level]) => (id && level ? [{ id, level }] : []));
  return { abilities: entry.abilities, talents };
}

/** Nome interno do item (blink, dagon_2, recipe_...), ou null fora do catálogo. */
export function itemKey(itemId: number): string | null {
  return ITEMS[String(itemId)]?.name ?? null;
}

/** Preço do item no catálogo (0 para o que não se compra). */
export function itemCost(itemId: number): number {
  return ITEMS[String(itemId)]?.cost ?? 0;
}
