// Nomes no dialeto do cliente do Dota em português: o herói pelo catálogo do site e o item pelo texto oficial da Valve
// (src/data/dota-item-nomes-pt.json, gerado das dicas de mouse por scripts/dota/gerar-nomes-de-item.mjs).

import nomesDeItem from "@/data/dota-item-nomes-pt.json";
import { getHeroById } from "@/lib/queries/heroes";

const ITENS = nomesDeItem as Record<string, string>;

export function nomeDoItem(chave: string): string | null {
  return ITENS[chave] ?? null;
}

export function nomeDoHeroi(heroiId: number): string {
  return getHeroById(heroiId)?.name_pt ?? `Herói ${heroiId}`;
}
