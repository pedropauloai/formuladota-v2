// As contas que a /planos mostra sobre o Battlepass: o anual frente a 12 mensalidades e o que o bônus de Shards do mês
// compra pela tabela de trocas. Regra pura. Preço e bônus moram só em src/lib/battlepass/config.ts e os preços das
// trocas em src/lib/loja/shards/trocas.ts (os mesmos que o banco cobra): aqui só se faz a conta.

import { BATTLEPASS } from "@/lib/battlepass/config";
import type { CosmeticRarity } from "@/lib/cosmetics";
import { PRECO_PARTIDA_SHARDS, PRECO_POR_RARIDADE } from "@/lib/loja/shards/trocas";

const MESES_DO_ANO = 12;

export interface ContaDoAnual {
  /** Quantas mensalidades o anual custa. */
  mesesPagos: number;
  /** Quantos meses o anual dura. */
  mesesLevados: number;
  mesesGratis: number;
  /** 12 mensalidades somadas: o que o ano sai no plano mensal. */
  totalNoMensalCents: number;
  /** O que o anual poupa frente a 12 mensalidades. */
  economiaCents: number;
}

/**
 * "Paga 10, leva 12": a conta do anual frente ao mensal. null quando o anual não é um número inteiro de mensalidades,
 * ou custa 12 delas ou mais, para a tela nunca prometer meses grátis que a conta não fecha.
 */
export function contaDoAnual(precoCents: number = BATTLEPASS.priceCents, anualCents: number = BATTLEPASS.annualCents): ContaDoAnual | null {
  if (precoCents <= 0 || anualCents <= 0) return null;
  const mesesPagos = anualCents / precoCents;
  if (!Number.isInteger(mesesPagos) || mesesPagos >= MESES_DO_ANO) return null;
  const totalNoMensalCents = precoCents * MESES_DO_ANO;
  return {
    mesesPagos,
    mesesLevados: MESES_DO_ANO,
    mesesGratis: MESES_DO_ANO - mesesPagos,
    totalNoMensalCents,
    economiaCents: totalNoMensalCents - anualCents,
  };
}

export interface TrocaDoBonus {
  chave: "partida" | CosmeticRarity;
  shards: number;
  /** Meses de bônus que pagam a troca sozinhos. */
  meses: number;
}

const RARIDADES: CosmeticRarity[] = ["comum", "raro", "epico", "lendario", "imortal"];

/** O que o bônus mensal compra: a partida no time do PPA e um cosmético de cada raridade, com os meses de bônus de cada. */
export function oQueOBonusCompra(bonusShards: number = BATTLEPASS.bonusShards): TrocaDoBonus[] {
  if (!Number.isFinite(bonusShards) || bonusShards <= 0) return [];
  const meses = (shards: number) => Math.ceil(shards / bonusShards);
  return [
    { chave: "partida", shards: PRECO_PARTIDA_SHARDS, meses: meses(PRECO_PARTIDA_SHARDS) },
    ...RARIDADES.map((r) => ({ chave: r, shards: PRECO_POR_RARIDADE[r], meses: meses(PRECO_POR_RARIDADE[r]) })),
  ];
}
