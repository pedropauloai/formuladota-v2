/**
 * Regerar ao atualizar o patch: pnpm gen:hero-abilities /caminho/para/scripts/npc/heroes
 * Use os arquivos extraídos do VPK do cliente Steam com Source 2 Viewer (-f scripts/npc/heroes/).
 * OpenDota dá os IDs e a lista de habilidades. Para talentos, o HUD da Valve coloca
 * Upgrade1/3/5/7 à direita e Upgrade2/4/6/8 à esquerda. Não use a ordem da OpenDota
 * para decidir o lado: ela não é garantida nem constante.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

type Catalog = Record<string, { abilities: number[]; talents: Array<[number, number]> }>;
type Hero = { id?: number; name?: string };
type Ability = { name: string; dname: string; img: string | null };

const root = resolve(import.meta.dirname, "..");
const output = resolve(root, "src/data/dota-hero-abilities.json");
const abilitiesFile = resolve(root, "src/data/dota-abilities.json");

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(url + " respondeu " + res.status);
  return res.json() as Promise<T>;
}

async function main() {
  const dir = process.argv[2];
  if (!dir) throw new Error("Informe o diretório scripts/npc/heroes extraído do cliente Steam. Sem os slots da Valve não há como verificar os lados.");
  const known = JSON.parse(readFileSync(output, "utf8")) as Catalog;
  const previousAbilities = JSON.parse(readFileSync(abilitiesFile, "utf8")) as Record<string, Ability>;
  const ids = new Map(Object.entries(previousAbilities).flatMap(([id, a]) =>
    /^\d+$/.test(id) ? [[a.name, Number(id)] as const] : [],
  ));
  const base = "https://api.opendota.com/api/constants/";
  const [byHero, abilityIds, heroes] = await Promise.all([
    get<Record<string, { abilities?: string[] }>>(base + "hero_abilities"),
    get<Record<string, string>>(base + "ability_ids"),
    get<Record<string, Hero>>(base + "heroes"),
  ]);
  for (const [id, name] of Object.entries(abilityIds)) if (/^\d+$/.test(id)) ids.set(name, Number(id));

  const files = new Map<number, string>();
  for (const file of readdirSync(dir)) {
    if (!/^npc_dota_hero_.+\.txt$/.test(file)) continue;
    const text = readFileSync(resolve(dir, file), "utf8");
    const heroId = text.match(/^\s*"HeroID"\s+"(\d+)"/m)?.[1];
    if (heroId) files.set(Number(heroId), text);
  }
  const catalog: Catalog = {};
  for (const hero of Object.values(heroes)) {
    const { id, name } = hero;
    if (!id || !name || !byHero[name]) continue;
    const original = files.get(id);
    if (!original) throw new Error("Herói ausente dos arquivos da Valve: " + name);
    const slots = [...original.matchAll(/^\s*"Ability(\d+)"\s+"(special_bonus_[^"]+)"/gm)]
      .map(([, slot, talent]) => ({ slot: Number(slot), talent: talent! })).sort((a, b) => a.slot - b.slot);
    if (slots.length !== 8 || new Set(slots.map(s => s.talent)).size !== 8) {
      throw new Error("O cliente não trouxe oito talentos distintos para " + name);
    }
    const levels = [10, 15, 20, 25];
    // Slots do jogo vêm direita, esquerda. O catálogo armazena esquerda, direita.
    const talents = levels.flatMap((level, i) => [slots[i * 2 + 1]!, slots[i * 2]!].map(({ talent }): [number, number] => {
      const abilityId = ids.get(talent);
      if (!abilityId) throw new Error("Sem ID de talento: " + talent + " (" + name + "). Confira o datafeed da Valve e atualize dota-abilities.json.");
      return [abilityId, level];
    }));
    const abilities = (byHero[name].abilities ?? []).flatMap(a => ids.get(a) ?? []);
    catalog[String(id)] = { abilities, talents };
  }
  if (Object.keys(known).some(id => !catalog[id])) throw new Error("Heróis do catálogo atual ficaram de fora; a geração foi cancelada.");
  writeFileSync(output, "{\n" + Object.entries(catalog).map(([id, entry]) =>
    "  " + JSON.stringify(id) + ": " + JSON.stringify(entry),
  ).join(",\n") + "\n}\n", "utf8");
  console.log("Habilidades e lados da árvore verificados para " + Object.keys(catalog).length + " heróis.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
