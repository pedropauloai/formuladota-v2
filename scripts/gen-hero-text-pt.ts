/**
 * Nomes oficiais em português das habilidades e dos talentos de cada herói, com o número do talento no lugar.
 * Fonte: datafeed da Valve (dota2.com/datafeed/herodata?language=brazilian&hero_id=N), um pedido por herói.
 * Saída: src/data/dota-hero-text-pt.json, { [heroId]: { abilities: { [id]: nome }, talents: { [id]: texto } } }.
 *
 * Uso: pnpm gen:hero-text. Regerar a cada patch, junto do gen:hero-abilities.
 * Usado pela ficha do herói no /meta (árvore de talentos e nomes das habilidades).
 */

import { readFileSync, writeFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { heroTextFromValve, type HeroText } from "../src/lib/dota/hero-meta/valve-hero-text";

// O nome do talento já resolvido em inglês (gen:abilities, da OpenDota): a reserva para o número que o datafeed
// da Valve não traz (habilidade escondida, como o Transporte Keen do Tinker).
const ABILITIES = JSON.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../src/data/dota-abilities.json"), "utf-8")) as Record<string, { dname?: string }>;
const fallback = (talentId: number): string | null => ABILITIES[String(talentId)]?.dname ?? null;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Um pedido por vez com uma folga entre eles: são 127 heróis, e a Valve não precisa de pressa.
const PAUSA_MS = 150;

async function heroText(heroId: number): Promise<HeroText | null> {
  const url = `https://www.dota2.com/datafeed/herodata?language=brazilian&hero_id=${heroId}`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; FORMULADOTA)" } });
  if (!res.ok) throw new Error(`herodata ${heroId} respondeu ${res.status}`);
  return heroTextFromValve(await res.json(), fallback);
}

async function main(): Promise<void> {
  const heroes = JSON.parse(readFileSync(resolve(ROOT, "src/data/dota-heroes.json"), "utf-8")) as Array<{ id: number }>;
  const catalog: Record<string, HeroText> = {};
  for (const { id } of heroes) {
    const text = await heroText(id);
    if (text) catalog[String(id)] = text;
    await new Promise((ok) => setTimeout(ok, PAUSA_MS));
  }
  const count = Object.keys(catalog).length;
  if (count < heroes.length - 2) {
    console.error(`Aviso: só ${count} de ${heroes.length} heróis vieram. Verifique o datafeed.`);
    process.exit(1);
  }
  writeFileSync(resolve(ROOT, "src/data/dota-hero-text-pt.json"), JSON.stringify(catalog) + "\n", "utf-8");
  console.log(`Gerados ${count} heróis em src/data/dota-hero-text-pt.json`);
}

main().catch((err) => {
  console.error("Erro inesperado em gen-hero-text-pt:", err);
  process.exit(1);
});
