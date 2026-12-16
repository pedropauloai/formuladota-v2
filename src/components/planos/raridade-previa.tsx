import { RARITY_META, type CosmeticRarity } from "@/lib/cosmetics";
import styles from "./raridade-previa.module.css";

// Recorte do provador, sem alterar a escala ou a distribuição do catálogo real.
const CORTES = { comum: 1, raro: 2, epico: 3, lendario: 4 } as const;
export type RaridadePrevia = keyof typeof CORTES & CosmeticRarity;

export function Raridade({ grau, rotulo }: { grau: RaridadePrevia; rotulo?: string }) {
  return (
    <span className={styles.grau} data-raridade={grau}>
      <svg aria-hidden viewBox={`0 0 ${CORTES[grau] * 7 + 3} 12`} height="12" width={CORTES[grau] * 7 + 3}>
        {Array.from({ length: CORTES[grau] }, (_, i) => (
          <path key={i} d="M0 11 4 1H9L5 11Z" transform={`translate(${i * 7} 0)`} fill="currentColor" />
        ))}
      </svg>
      {rotulo ?? RARITY_META[grau].label}
    </span>
  );
}
