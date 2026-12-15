import styles from "./tracado-frame.module.css";

/**
 * Moldura Traçado: dois cantos com corte a 45° da linguagem FORMULADOTA.
 * Ocupa apenas a folga externa: a foto, o anel de XP e o nível ficam intactos.
 * Traços com largura fixa preservam a leitura inclusive no avatar de 24 px.
 */
const CANTOS = ["M2 26V12L12 2H30", "M70 46V60L60 70H42"] as const;

export function TracadoFrame({ reflexo = false }: { reflexo?: boolean }) {
  const cantos = CANTOS.join("");
  return (
    <svg
      className="pointer-events-none absolute -left-[5px] -top-[5px] overflow-visible"
      style={{ width: "calc(100% + 10px)", height: "calc(100% + 10px)" }}
      viewBox="0 0 72 72"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-moldura="tracado"
    >
      <path d={cantos} stroke="var(--color-bg-deep)" strokeWidth="4.5" vectorEffect="non-scaling-stroke" />
      <path d={cantos} stroke="var(--color-brand-primary)" strokeWidth="2.8" vectorEffect="non-scaling-stroke" />
      <path d="M12 6H24M60 66H48" stroke="var(--color-metal-iron)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      {reflexo && CANTOS.map((canto) => (
        <path
          key={canto}
          d={canto}
          pathLength={100}
          stroke="var(--color-metal-silver)"
          strokeWidth="1.55"
          vectorEffect="non-scaling-stroke"
          className={styles.reflexo}
          data-tracado-reflexo=""
        />
      ))}
    </svg>
  );
}
