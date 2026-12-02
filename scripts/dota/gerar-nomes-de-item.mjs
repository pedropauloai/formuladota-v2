// Gera src/data/dota-item-nomes-pt.json: o nome oficial de cada item no cliente do Dota em português, tirado das dicas
// de mouse (public/dicas/pt/item, texto da Valve gerado pelo pnpm gen:dicas). O Relatório FORMULADOTA escreve o item com este
// nome (src/lib/analise/relatorio/nomes.ts). Roda junto do pnpm gen:dicas; o teste confere que nenhum item ficou de fora.
// Uso: node scripts/dota/gerar-nomes-de-item.mjs

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const pasta = join("public", "dicas", "pt", "item");
const nomes = {};
for (const arquivo of readdirSync(pasta).filter((a) => a.endsWith(".json")).sort()) {
  const { nome } = JSON.parse(readFileSync(join(pasta, arquivo), "utf8"));
  if (typeof nome === "string" && nome.length > 0) nomes[arquivo.slice(0, -5)] = nome;
}
writeFileSync(join("src", "data", "dota-item-nomes-pt.json"), `${JSON.stringify(nomes, null, 1)}\n`);
console.log(`${Object.keys(nomes).length} nomes de item em src/data/dota-item-nomes-pt.json`);
