import type { Cosmetic, CosmeticRarity, CosmeticSlot } from "@/lib/cosmetics";
import type { Modelo } from "@/components/cosmetics/aro";
import type { Estilo } from "@/app/planos/previa-identidade/entrada";
import type { Selo } from "@/app/planos/previa-identidade/gravura";
import { textos } from "@/app/planos/previa-identidade/textos";

const frames = {
  aco: ["Aço Escovado", "comum"], cobre: ["Cobre Batido", "comum"],
  mare: ["Maré Alta", "raro"], gelo: ["Geada", "raro"],
  tracado: ["Traçado", "epico"], raio: ["Arco Voltaico", "epico"],
  coroa: ["Coroa Solar", "lendario"], eclipse: ["Eclipse", "lendario"],
  forja: ["Fórmula", "raro"], dourada: ["Dourada", "epico"], mistica: ["Mística", "imortal"],
} as const satisfies Record<Modelo, readonly [string, CosmeticRarity]>;

const backgrounds = {
  "vigilia-do-rio": ["Vigília do Rio", "comum"], "estandarte-da-forja": ["Estandarte da Forja", "raro"],
  "orrerio-do-eclipse": ["Orrério do Eclipse", "lendario"], "portal-das-mares": ["Portal das Marés", "epico"],
  "bosque-do-ocaso": ["Bosque do Ocaso", "lendario"],
} as const satisfies Record<string, readonly [string, CosmeticRarity]>;

const plates = {
  largada: ["largada", "comum"], mare: ["mare", "raro"],
  convergencia: ["placa", "epico"], sol: ["sol", "lendario"],
} as const satisfies Record<Estilo, readonly [keyof typeof textos.pt, CosmeticRarity]>;

const seals = {
  olho: ["olho", "comum"], mapa: ["mapa", "comum"], formacao: ["selo", "raro"], farol: ["farol", "raro"],
  juntos: ["juntos", "epico"], funcoes: ["funcoes", "epico"], brasa: ["brasa", "lendario"], tempo: ["tempo", "lendario"],
} as const satisfies Record<Selo, readonly [keyof typeof textos.pt, CosmeticRarity]>;

type Locale = keyof typeof textos;

function catalog(locale: Locale): Cosmetic[] {
  const t = textos[locale];
  const entrada = { pt: "Entrada", en: "Entrance", es: "Entrada" }[locale];
  const list: Cosmetic[] = [];
  const add = (id: string, slot: CosmeticSlot, name: string, rarity: CosmeticRarity, assetRef: Cosmetic["assetRef"]) => {
    list.push({ id: `admin:${id}`, slug: `admin-${id}`, slot, name, description: null, rarity,
      source: "comunidade", requirement: { kind: "locked" }, assetRef, sortOrder: 1000 + list.length });
  };
  for (const [modelo, [name, rarity]] of Object.entries(frames)) {
    add(`frame-${modelo}`, "frame", name, rarity, { kind: "aro", model: modelo });
  }
  // Os JPGs do acervo Dota 2 já têm IDs próprios de catálogo; não use IDs artificiais para eles.
  for (const [modelo, [name, rarity]] of Object.entries(backgrounds)) {
    add(`theme-${modelo}`, "profile_theme", name, rarity, { kind: "image", image: `/cosmeticos/fundos/${modelo}.svg` });
  }
  for (const [modelo, [label, rarity]] of Object.entries(seals)) {
    add(`seal-${modelo}`, "badge", t[label], rarity, { kind: "admin-seal", modelo });
  }
  for (const [modelo, [label, rarity]] of Object.entries(plates)) {
    add(`plate-${modelo}`, "name_effect", t[label], rarity, { kind: "admin-plate", modelo });
    add(`entry-${modelo}`, "name_effect", `${entrada}: ${t[label]}`, rarity, { kind: "admin-entry", modelo });
  }
  return list;
}

// Identificadores só resolvem aprovados. Autorização e persistência pertencem à action.
export const ADMIN_COSMETICS: readonly Cosmetic[] = catalog("pt");

function signature({ slot, assetRef: ref }: Pick<Cosmetic, "slot" | "assetRef">): string | null {
  if (slot === "profile_theme" && typeof ref.image === "string") return `theme:${ref.image}`;
  if (slot === "frame") {
    if (ref.kind === "tracado") return "frame:tracado";
    if (ref.kind === "solid" && ref.color === "brand") return "frame:forja";
    if (ref.kind === "solid" && ref.color === "gold") return "frame:dourada";
    if (ref.kind === "animated" && ref.color === "brand") return "frame:mistica";
    if (ref.kind === "animated" && ref.color === "gold") return "frame:coroa";
    if (ref.kind === "aro" && typeof ref.model === "string") return `frame:${ref.model}`;
  }
  return null;
}

/** Anexa somente amostras sem equivalente visual existente, preservando IDs reais. */
export function additionalAdminCosmetics(existing: readonly Pick<Cosmetic, "slot" | "assetRef">[], locale: string): Cosmetic[] {
  const signatures = new Set(existing.map(signature).filter(Boolean));
  const translated = locale === "en" || locale === "es" ? catalog(locale) : ADMIN_COSMETICS;
  return translated.filter((item) => {
    const key = signature(item);
    return key === null || !signatures.has(key);
  });
}

function includesKey<T extends string>(set: Record<T, unknown>, key: unknown): key is T {
  return typeof key === "string" && Object.hasOwn(set, key);
}
export const isAdminPlateModel = (key: unknown): key is Estilo => includesKey(plates, key);
export const isAdminSealModel = (key: unknown): key is Selo => includesKey(seals, key);
