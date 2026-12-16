import type { CSSProperties } from "react";
import type { AcabamentoNome } from "@/components/profile/assinatura-social";
import styles from "./entrada.module.css";

export type Estilo = AcabamentoNome | "mare" | "sol";

// Ângulo, distância em em e atraso relativo: a faísca acompanha a placa no tamanho real.
const trajetorias = [
  [185, 2.8, 0], [168, 1.9, .025], [192, 2.15, .06], [159, 1.3, .11],
  [13, 1.15, .04], [-24, 1.35, .09], [175, 3.8, .11], [203, 1.7, .02],
  [39, .92, .015], [-44, .9, .12], [188, 3.75, .15], [165, 2.1, .18],
] as const;
const quantidade = { largada: 4, mare: 6, convergencia: 8, sol: 12 } as const;

export function Entrada({ estilo }: { estilo: Estilo }) {
  return (
    <span className={styles.entrada} data-entrada={estilo} aria-hidden="true">
      <span className={styles.trilho} />
      <span className={styles.frente} />
      <span className={styles.foco}>
        <span className={styles.luz} />
        {trajetorias.slice(0, quantidade[estilo]).map(([angulo, alcance, atraso]) => (
          <span key={angulo} className={styles.faisca} style={{
            "--angulo": angulo + "deg", "--alcance": alcance + "em", "--atraso": atraso,
          } as CSSProperties} />
        ))}
      </span>
    </span>
  );
}
