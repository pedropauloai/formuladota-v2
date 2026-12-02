/**
 * Gera os apelidos oficiais dos heróis para a busca do site (Ctrl+K).
 *
 * Fonte: o "NameAliases" de cada herói nos arquivos do jogo instalado (scripts/npc/heroes/npc_dota_hero_*.txt dentro do
 * pak01_dir.vpk, o mesmo VPK do `pnpm gen:dicas`), a lista que o próprio cliente usa na busca de heróis ("am;wei"), e o
 * nome interno do arquivo ("furion", "nevermore"). Os apelidos brasileiros que faltam ficam à parte, em
 * src/lib/busca/apelidos.ts.
 *
 * Saída: src/data/dota-hero-aliases.json, um herói por linha. Para (código 1) se algum herói do catálogo
 * (src/data/dota-heroes.json) não estiver no jogo instalado: atualize o Dota 2 na Steam, ou o catálogo (`pnpm gen:heroes`).
 * Refazer a cada patch, com o Dota atualizado:
 *   pnpm gen:apelidos [--vpk "C:/.../game/dota/pak01_dir.vpk"]
 */

import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import catalogo from "../../src/data/dota-heroes.json";
import { lerApelidosDoJogo } from "../../src/lib/busca/apelidos";
import type { ApelidosDoJogo } from "../../src/lib/busca/herois";
import { lerKv, type NoKv } from "../../src/lib/dota/dicas/kv";
import { lerDoVpk, lerIndice, VPK_PADRAO } from "./vpk";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SAIDA = join(RAIZ, "src", "data", "dota-hero-aliases.json");
const ARQUIVO_DE_HEROI = /^scripts\/npc\/heroes\/npc_dota_hero_([a-z0-9_]+)\.txt$/;

function argumento(nome: string): string | undefined {
  const i = process.argv.indexOf(`--${nome}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

/** Os heróis de um arquivo do jogo (um por arquivo, dentro do bloco "DOTAHeroes"). */
function heroisDoArquivo(texto: string): ApelidosDoJogo[] {
  const raiz = lerKv(texto).dotaheroes;
  if (typeof raiz !== "object") return [];
  return Object.entries(raiz).flatMap(([nome, bloco]): ApelidosDoJogo[] => {
    if (typeof bloco !== "object" || !nome.startsWith("npc_dota_hero_")) return [];
    const id = Number((bloco as NoKv).heroid);
    if (!Number.isInteger(id) || id <= 0) return [];
    const apelidos = (bloco as NoKv).namealiases;
    return [{ id, interno: nome.slice("npc_dota_hero_".length), apelidos: lerApelidosDoJogo(typeof apelidos === "string" ? apelidos : undefined) }];
  });
}

function main(): void {
  const vpk = argumento("vpk") ?? VPK_PADRAO;
  const indice = lerIndice(vpk);
  const doJogo = new Map<number, ApelidosDoJogo>();
  for (const caminho of indice.keys()) {
    if (!ARQUIVO_DE_HEROI.test(caminho)) continue;
    for (const heroi of heroisDoArquivo(lerDoVpk(vpk, indice, caminho).toString("utf8"))) doJogo.set(heroi.id, heroi);
  }
  const faltando = catalogo.filter((h) => !doJogo.has(h.id)).map((h) => `${h.id} ${h.name_en}`);
  if (faltando.length) {
    console.error(`Heróis do catálogo que não estão no jogo instalado: ${faltando.join(", ")}. Atualize o Dota 2 e rode de novo.`);
    process.exit(1);
  }
  const doCatalogo = new Set(catalogo.map((h) => h.id));
  const fora = [...doJogo.values()].filter((h) => !doCatalogo.has(h.id)).map((h) => `${h.id} ${h.interno}`);
  if (fora.length) console.log(`No jogo e fora do catálogo (ficam de fora da busca): ${fora.join(", ")}`);
  const linhas = [...doJogo.values()]
    .filter((h) => doCatalogo.has(h.id))
    .sort((a, b) => a.id - b.id)
    .map((h) => `  ${JSON.stringify(h)}`);
  writeFileSync(SAIDA, `[\n${linhas.join(",\n")}\n]\n`, "utf8");
  const comApelido = linhas.length - [...doJogo.values()].filter((h) => doCatalogo.has(h.id) && h.apelidos.length === 0).length;
  console.log(`Gravados ${linhas.length} heróis (${comApelido} com apelido oficial) em src/data/dota-hero-aliases.json.`);
}

main();
