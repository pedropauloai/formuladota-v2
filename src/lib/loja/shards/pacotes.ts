// Pacotes de Shards (spec: docs/loja/shards.md). Regra pura: a escala (R$ 1 = 100 Shards) e o bônus de cada
// pacote. O catálogo de verdade é o banco (store_product_variants.shards, migration 224); daqui saem a conta do
// bônus que a tela mostra e a conferência de que a opção do banco não vende Shards abaixo da escala.

/** R$ 1 = 100 Shards: cada centavo pago vale 1 Shard (decisão do PPA de 01/12/2026). */
export const SHARDS_POR_REAL = 100;

/** Os pacotes aprovados pelo PPA: R$ 10 = 1.000, R$ 25 = 2.750 (10%) e R$ 50 = 6.000 (20%). */
export const PACOTES_APROVADOS = [
  { precoCents: 1000, bonusPct: 0 },
  { precoCents: 2500, bonusPct: 10 },
  { precoCents: 5000, bonusPct: 20 },
] as const;

export interface Pacote {
  id: string;
  slug: string;
  label: string;
  precoCents: number;
  shards: number;
  /** Bônus em porcentagem inteira (0, 10, 20). */
  bonusPct: number;
  /** Shards a mais que a escala daria pelo mesmo valor. */
  bonusShards: number;
}

/** Shards que o valor compra sem bônus. */
export function shardsSemBonus(precoCents: number): number {
  return (precoCents * SHARDS_POR_REAL) / 100;
}

/** Shards de um pacote: o valor na escala mais o bônus, arredondado para baixo. */
export function shardsDoPacote(precoCents: number, bonusPct: number): number {
  if (!Number.isInteger(precoCents) || precoCents <= 0) throw new Error("preço do pacote inválido");
  if (!Number.isInteger(bonusPct) || bonusPct < 0) throw new Error("bônus do pacote inválido");
  return Math.floor((shardsSemBonus(precoCents) * (100 + bonusPct)) / 100);
}

export function bonusEmShards(precoCents: number, shards: number): number {
  return shards - shardsSemBonus(precoCents);
}

/** O bônus do pacote em porcentagem inteira, arredondada para baixo. */
export function bonusDoPacote(precoCents: number, shards: number): number {
  return Math.floor((bonusEmShards(precoCents, shards) * 100) / shardsSemBonus(precoCents));
}

export interface LinhaDoPacote {
  id: string;
  slug: string;
  label: string;
  price_cents: number;
  shards: number | null;
}

/** A opção do banco como a tela usa; null quando ela não é um pacote válido (sem Shards ou abaixo da escala). */
export function paraPacote(linha: LinhaDoPacote): Pacote | null {
  const { shards, price_cents: precoCents } = linha;
  if (shards === null || !Number.isInteger(shards) || !Number.isInteger(precoCents) || precoCents <= 0) return null;
  if (shards < shardsSemBonus(precoCents)) return null;
  return {
    id: linha.id,
    slug: linha.slug,
    label: linha.label,
    precoCents,
    shards,
    bonusPct: bonusDoPacote(precoCents, shards),
    bonusShards: bonusEmShards(precoCents, shards),
  };
}
