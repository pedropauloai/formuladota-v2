// O endereço da ficha do herói: /meta/<nome-do-herói>?position=1..5&faixa=imm|di|la|ca|hg&aba=...
// O nome vem do inglês do catálogo ("shadow-fiend"); o nome interno antigo ("nevermore") e o id também acham o
// herói. A Build é a aba padrão e fica fora da URL. Lógica pura.

import heroesCatalog from "@/data/dota-heroes.json";
import { isFaixa, type Faixa } from "./faixas";
import { one, type Params } from "../meta/url-state";
import { heroSlug } from "./slug";

export { heroSlug };

export const HERO_TABS = ["build", "confrontos", "partidas", "patch", "tendencia"] as const;
export type HeroTab = (typeof HERO_TABS)[number];

export interface HeroPageState {
  /** null: a página escolhe a função mais jogada do herói na faixa. */
  position: number | null;
  faixa: Faixa | null;
  tab: HeroTab;
}

export interface CatalogHero {
  id: number;
  slug: string;
  name_en: string;
  primary_attr: string;
  complexity: number;
  roles: string[];
  image_full: string;
  image_icon: string;
}

const HEROES = heroesCatalog as CatalogHero[];

export type HeroNeighbor = { name: string; slug: string };
export type HeroNeighbors = { previous: HeroNeighbor; next: HeroNeighbor };
const nameOrder = new Intl.Collator("en", { sensitivity: "base" });
const alphabetical = [...HEROES].sort((a, b) => nameOrder.compare(a.name_en, b.name_en) || a.id - b.id);
const indexById = new Map(alphabetical.map((hero, index) => [hero.id, index]));
const neighbor = (hero: CatalogHero): HeroNeighbor => ({ name: hero.name_en, slug: heroSlug(hero.name_en) });

export function heroNeighbors(id: number): HeroNeighbors | null {
  const index = indexById.get(id);
  if (index === undefined || alphabetical.length < 2) return null;
  const previous = alphabetical[(index + alphabetical.length - 1) % alphabetical.length];
  const next = alphabetical[(index + 1) % alphabetical.length];
  return previous && next ? { previous: neighbor(previous), next: neighbor(next) } : null;
}

const BY_SLUG = new Map<string, CatalogHero>();
for (const h of HEROES) {
  BY_SLUG.set(heroSlug(h.name_en), h);
  if (!BY_SLUG.has(h.slug)) BY_SLUG.set(h.slug, h);
  BY_SLUG.set(String(h.id), h);
}

export function heroBySlug(slug: string): CatalogHero | null {
  return BY_SLUG.get(decodeURIComponent(slug).toLowerCase()) ?? null;
}

export function heroById(id: number): CatalogHero | null {
  return BY_SLUG.get(String(id)) ?? null;
}

export function parseHeroState(params: Params): HeroPageState {
  const position = Number(one(params, "position"));
  const faixa = one(params, "faixa");
  const tab = one(params, "aba");
  return {
    position: Number.isInteger(position) && position >= 1 && position <= 5 ? position : null,
    faixa: isFaixa(faixa) ? faixa : null,
    tab: (HERO_TABS as readonly string[]).includes(tab ?? "") ? (tab as HeroTab) : "build",
  };
}

/** Link da ficha com alguma coisa trocada; função e faixa já escolhidas vão sempre junto. */
export function heroHref(slug: string, state: HeroPageState, change: Partial<HeroPageState>): string {
  const next = { ...state, ...change };
  const q = new URLSearchParams();
  if (next.position) q.set("position", String(next.position));
  if (next.faixa) q.set("faixa", next.faixa);
  if (next.tab !== "build") q.set("aba", next.tab);
  const query = q.toString();
  return query ? `/meta/${slug}?${query}` : `/meta/${slug}`;
}
