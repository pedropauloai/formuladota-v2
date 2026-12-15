import styles from "./tracado-frame.module.css";

const CANTOS = ["M2 26V12L12 2H30", "M70 46V60L60 70H42"] as const;
const CHANFROS = "M7 24V15L15 7H29M65 48V57L57 65H43";
const MARCAS = "M17 9h9M55 63h-9";
const PLACAS = "M.8 28V13L13 .8H32L29 5H15L5 15V25ZM71.2 44V59L59 71.2H40L43 67H57L67 57V47Z";

export type TracadoPreset = "pulso" | "feixe" | "faiscas";

/** Moldura Traçado: somente a folga externa, sem tocar no nível, na foto ou no anel de XP. */
export function TracadoFrame({ reflexo = false, preset }: { reflexo?: boolean; preset?: TracadoPreset }) {
  const cantos = CANTOS.join("");
  const comFeixe = preset === "feixe" || preset === "faiscas";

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
      <path d={cantos} stroke="var(--color-bg-deep)" strokeWidth={comFeixe ? 5.2 : 4.5} vectorEffect="non-scaling-stroke" />
      {preset === "faiscas" && <path d={PLACAS} fill="var(--color-bg-surface)" stroke="var(--color-metal-iron)" strokeWidth=".65" vectorEffect="non-scaling-stroke" />}
      {comFeixe && <path d={CHANFROS} stroke="var(--color-metal-iron)" strokeWidth="1.25" opacity=".8" vectorEffect="non-scaling-stroke" />}
      <path d={cantos} stroke="var(--color-brand-primary)" strokeWidth="2.8" vectorEffect="non-scaling-stroke" />
      <path d="M12 6H24M60 66H48" stroke="var(--color-metal-iron)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      {preset === "faiscas" && <path d={MARCAS} stroke="var(--color-metal-silver)" strokeWidth=".7" opacity=".55" vectorEffect="non-scaling-stroke" />}

      {reflexo && preset === "pulso" && (
        <path
          d={cantos}
          stroke="var(--color-metal-silver)"
          strokeWidth="1.7"
          vectorEffect="non-scaling-stroke"
          className={styles.pulso}
          data-tracado-pulso=""
        />
      )}
      {reflexo && !comFeixe && CANTOS.map((canto) => (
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
      {reflexo && comFeixe && CANTOS.map((canto, i) => (
        <g key={canto} className={i === 1 ? styles.defasado : undefined}>
          <path
            d={canto}
            pathLength={100}
            stroke="var(--color-metal-silver)"
            strokeWidth="2.45"
            vectorEffect="non-scaling-stroke"
            className={styles.feixe}
            data-tracado-feixe=""
          />
          <path
            d={canto}
            pathLength={100}
            stroke="var(--color-text-display)"
            strokeWidth="1.7"
            vectorEffect="non-scaling-stroke"
            className={styles.nucleo}
            data-tracado-nucleo=""
          />
        </g>
      ))}
      {reflexo && preset === "faiscas" && (
        <>
          <path d="M6 9 2 6M9 6 8 1.8" stroke="var(--color-metal-silver)" strokeWidth="1.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" className={styles.faisca} data-tracado-faisca="" />
          <path d="M66 63l4 3M63 66l1 4.2" stroke="var(--color-metal-silver)" strokeWidth="1.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" className={styles.faisca} data-tracado-faisca="" />
        </>
      )}
    </svg>
  );
}
