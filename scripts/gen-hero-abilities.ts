/**
 * Catálogo das habilidades de cada herói, com o nível de cada talento (10, 15, 20 e 25).
 * Fonte: OpenDota /constants/hero_abilities (habilidades e talentos por nome, com o nível do talento de 1 a 4)
 * e /constants/ability_ids (id da Valve para cada nome) + /constants/heroes (nome interno para o id do herói).
 * Saída: src/data/dota-hero-abilities.json, { [heroId]: { abilities: [id...], talents: [[id, nível]...] } }.
 *
 * Uso: pnpm gen:hero-abilities. Regerar a cada patch, junto do gen:abilities (talento novo ganha id novo).
 * Usado pela ficha do herói no /meta (árvore de talentos e ordem das habilidades).
 */

import { writeFileSync, mkdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

interface HeroAbilitiesEntry {
  abilities?: string[];
  talents?: Array<{ name?: string; level?: number }>;
}

interface OpenDotaHero {
  id?: number;
  name?: string;
}

type Catalog = Record<string, { abilities: number[]; talents: Array<[number, number]> }>;

// O nível do talento na OpenDota vai de 1 a 4; no jogo, 10, 15, 20 e 25.
const TALENT_LEVELS: Record<number, number> = { 1: 10, 2: 15, 3: 20, 4: 25 };

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.opendota.com/api${path}`);
  if (!res.ok) throw new Error(`${path} retornou ${res.status}: ${res.statusText}`);
  return res.json() as Promise<T>;
}

function entryOf(entry: HeroAbilitiesEntry, idOf: Map<string, number>): Catalog[string] {
  const abilities = (entry.abilities ?? []).flatMap((name) => {
    const id = idOf.get(name);
    return id ? [id] : [];
  });
  const talents = (entry.talents ?? []).flatMap((t): Array<[number, number]> => {
    const id = t.name ? idOf.get(t.name) : undefined;
    const level = t.level ? TALENT_LEVELS[t.level] : undefined;
    return id && level ? [[id, level]] : [];
  });
  return { abilities, talents };
}

async function main(): Promise<void> {
  console.log("Buscando habilidades por herói na OpenDota API...");
  const [byHero, abilityIds, heroes] = await Promise.all([
    fetchJson<Record<string, HeroAbilitiesEntry>>("/constants/hero_abilities"),
    fetchJson<Record<string, string>>("/constants/ability_ids"),
    fetchJson<Record<string, OpenDotaHero>>("/constants/heroes"),
  ]);
  const idOf = new Map(Object.entries(abilityIds).map(([id, name]) => [name, Number(id)]));
  const heroIdOf = new Map(Object.values(heroes).flatMap((h) => (h.name && h.id ? [[h.name, h.id] as const] : [])));

  const catalog: Catalog = {};
  for (const [name, entry] of Object.entries(byHero)) {
    const heroId = heroIdOf.get(name);
    if (heroId) catalog[String(heroId)] = entryOf(entry, idOf);
  }

  const count = Object.keys(catalog).length;
  if (count < 120) {
    console.error(`Aviso: apenas ${count} heróis. Esperado >=120. Verifique a API.`);
    process.exit(1);
  }
  const outPath = resolve(dirname(fileURLToPath(import.meta.url)), "../src/data/dota-hero-abilities.json");
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(catalog) + "\n", "utf-8");
  console.log(`Gerados ${count} heróis em src/data/dota-hero-abilities.json`);
}

main().catch((err) => {
  console.error("Erro inesperado em gen-hero-abilities:", err);
  process.exit(1);
});
