/**
 * Moldura Traçado: dois cantos com corte a 45° da linguagem FORMULADOTA.
 * Ocupa apenas a folga externa: a foto, o anel de XP e o nível ficam intactos.
 * Traços com largura fixa preservam a leitura inclusive no avatar de 24 px.
 */
export function TracadoFrame() {
  const cantos = "M2 26V12L12 2H30M70 46V60L60 70H42";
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
    </svg>
  );
}
