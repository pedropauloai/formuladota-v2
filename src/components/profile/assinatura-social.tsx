import { useId } from "react";
import styles from "./assinatura-social.module.css";

export type AcabamentoNome = "largada" | "convergencia";

interface AssinaturaProps {
  nome: string;
  acabamento?: AcabamentoNome | null;
  /** Rótulo localizado; só passar se o selo estiver equipado e já validado no servidor. */
  rotuloPrimeiraFormacao?: string;
  /** Somente no aceite confirmado ou numa prévia acionada. Não usar em listas/hover. */
  entrada?: string | number;
}

/** Substitui apenas o texto do nome. Avatar, nível, presença e medalha continuam fora. */
export function AssinaturaSocial({ nome, acabamento, rotuloPrimeiraFormacao, entrada }: AssinaturaProps) {
  const estilo = acabamento === "largada" || acabamento === "convergencia" ? acabamento : null;
  if (!estilo && !rotuloPrimeiraFormacao) return <>{nome}</>;

  return (
    <span className={styles.placa} data-fd-acabamento={estilo ?? "natural"}>
      <bdi className={styles.nome}>{nome}</bdi>
      {estilo && <Alhetas />}
      {rotuloPrimeiraFormacao && <SeloFormacao rotulo={rotuloPrimeiraFormacao} />}
      {estilo === "convergencia" && entrada !== undefined && (
        <span className={styles.entrada} key={entrada} aria-hidden="true">
          <span className={styles.trilha} />
          <span className={styles.encontro} />
        </span>
      )}
    </span>
  );
}

// Dois filetes de esmalte e um de aço. A curva acompanha o gesto do F do FORMULADOTA.
function Alhetas() {
  return (
    <svg aria-hidden="true" viewBox="0 0 72 44" className={styles.alhetas}>
      {[0, 14, 28].map((x) => (
        <g key={x} transform={`translate(${x} 0)`} className={x === 28 ? styles.aco : styles.tinta}>
          <path d="M0 43Q8 41 12 25L16 12Q19 1 30 1H43L35 9H28Q24 9 22 16L18 30Q14 44 0 43Z" fill="var(--sombra)" />
          <path d="M0 41Q7 39 11 25L15 12Q18 1 29 1H42L34 8H28Q23 8 21 15L17 29Q13 41 0 41Z" fill="var(--corpo)" />
          <path d="M0 41Q7 39 11 25L15 12Q18 1 29 1H42L34 4H28Q19 4 17 13L13 27Q10 38 0 41Z" fill="var(--luz)" />
          <path d="M18 7Q21 1 29 1H42L38 2H29Q23 2 18 7Z" fill="var(--color-text-display)" />
          <path d="M3 40Q10 36 13 26L17 14L18 17Q13 38 3 40Z" fill="var(--luz)" />
        </g>
      ))}
    </svg>
  );
}

/** Cinco peças se encaixam numa só. Sem número, estrelas, louros ou brasão de patente. */
export function SeloFormacao({ rotulo }: { rotulo: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 104 104" role="img" aria-label={rotulo} className={styles.selo}>
      <defs>
        <linearGradient id={id} x1=".1" y1="0" x2=".9" y2="1">
          <stop stopColor="var(--color-gold-bright)" />
          <stop offset=".26" stopColor="var(--color-gold-cream)" />
          <stop offset=".5" stopColor="var(--color-gold)" />
          <stop offset=".78" stopColor="var(--color-gold-muted)" />
          <stop offset="1" stopColor="var(--color-gold-bright)" />
        </linearGradient>
      </defs>
      <path d="M52 3 97 36 80 89H24L7 36Z" fill="var(--color-bg-deep)" />
      {[0, 72, 144, 216, 288].map((a) => (
        <g key={a} transform={`rotate(${a} 52 52)`}>
          <path d="M28 20 52 1 78 21 67 28 52 18 37 29Z" fill="var(--color-bg-deep)" />
          <path d="M30 20 52 3 75 20 67 25 52 15 38 26Z" fill={`url(#${id})`} />
          <path d="M30 20 52 3 75 20 52 8Z" fill="var(--color-gold-cream)" />
          <path d="M52 9 70 22 67 25 52 15 38 26 36 24Z" fill="var(--color-gold-muted)" />
          <path d="M36 34 52 20 63 31 42 43Z" fill={`url(#${id})`} />
          <path d="M36 34 52 20 51 25 40 35 42 43Z" fill="var(--color-gold-cream)" />
          <path d="M40 35 51 25 61 31 43 41Z" fill="var(--color-brand-primary-deep)" />
          <path d="M40 35 51 25 48 35 43 41Z" fill="var(--color-brand-text)" />
          <path d="M51 25 61 31 48 35Z" fill="var(--color-brand-primary)" />
          <path d="M40 35 51 25 49 29Z" fill="var(--color-gold-cream)" />
          <path d="M52 9 55 12 52 15 49 12Z" fill="var(--color-gold)" />
        </g>
      ))}
      <path d="M52 39 64 48 59 63H45L40 48Z" fill={`url(#${id})`} stroke="var(--color-bg-deep)" strokeWidth="3" />
      <path d="M52 42 60 49 52 54 44 49Z" fill="var(--color-gold-cream)" />
    </svg>
  );
}
