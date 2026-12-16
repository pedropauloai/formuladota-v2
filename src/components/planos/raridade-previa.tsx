import type { CosmeticRarity } from "@/lib/cosmetics";

/** Os protótipos só têm quatro graus propostos. A coleção conserva Imortal. */
export type RaridadePrevia = Exclude<CosmeticRarity, "imortal">;
export { Raridade } from "@/components/cosmetics/raridade";
