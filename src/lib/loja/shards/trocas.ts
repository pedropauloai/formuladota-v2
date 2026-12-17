// Trocas de Shards (spec: docs/loja/shards.md): o que se compra com Shards e por quanto. Regra pura. A cobrança
// de verdade é do banco (shards_trocar_por_partida e shards_trocar_por_cosmetico, migration 224), com os mesmos
// preços: mudar um preço aqui muda lá também, e os dois testes amarram.

import type { CosmeticRarity, CosmeticRequirement } from "@/lib/cosmetics";

/** O que os Shards compram. Lugar na frente da fila nunca entra aqui: a vez é a do revezamento. */
export const TIPOS_DE_TROCA = ["partida", "cosmetico"] as const;
export type TipoDeTroca = (typeof TIPOS_DE_TROCA)[number];

/** 1 partida na party do PPA: 1.500 Shards, os R$ 15 da partida avulsa na escala. */
export const PRECO_PARTIDA_SHARDS = 1500;

/** Cosmético da coleção pela raridade, de 1.000 a 5.000 (tabela do spec). */
export const PRECO_POR_RARIDADE: Record<CosmeticRarity, number> = {
  comum: 1000,
  raro: 2000,
  epico: 3000,
  lendario: 4000,
  imortal: 5000,
};

/** Preço pela raridade somente para uma troca autorizada. Mérito sozinho não coloca a peça à venda. */
export function precoDoCosmetico(item: { rarity: CosmeticRarity; requirement: CosmeticRequirement; trocaShards?: boolean }): number | null {
  if (item.trocaShards !== true || item.requirement.kind !== "merito") return null;
  return PRECO_POR_RARIDADE[item.rarity] ?? null;
}

export type EstadoDaTroca =
  | { tipo: "trocar" }
  | { tipo: "falta"; faltam: number }
  | { tipo: "tem" }
  | { tipo: "entrar" }
  | { tipo: "fora" };

/** O botão de uma troca: trocar, quanto falta, já é seu, entrar para trocar ou nada (fora da venda). */
export function estadoDaTroca({ preco, saldo, jaTem }: { preco: number | null; saldo: number | null; jaTem: boolean }): EstadoDaTroca {
  if (preco === null) return { tipo: "fora" };
  if (jaTem) return { tipo: "tem" };
  if (saldo === null) return { tipo: "entrar" };
  return saldo >= preco ? { tipo: "trocar" } : { tipo: "falta", faltam: preco - saldo };
}
