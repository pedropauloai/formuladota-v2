import { cn } from "@/lib/utils";
import styles from "./hub-emblem.module.css";

// Quinas chanfradas, corte oblíquo e metal lapidado nas cinco peças.
// Um único desenho por destino, sem scripts nem arquivos externos.
const insignias = {
  jogar: (
    <>
      <g className={styles.bladeA}>
        <path d="M3 2.5 9 4l12 13-3.6 3.6L4 8.5Z" />
        <path d="M5 4.5 19.6 19" className={styles.seam} />
        <path d="m16 23 7-7 2 1-2.5 3.5 5.8 5.8-2 2-5.8-5.8L17 25Z" />
      </g>
      <g className={styles.bladeB}>
        <path d="m29 2.5-6 1.4L11 17l3.6 3.6L28 8.5Z" stroke="var(--color-bg-base)" strokeWidth="1.6" paintOrder="stroke" />
        <path d="M27 4.5 12.4 19" className={styles.seam} />
        <path d="m16 23-7-7-2 1 2.5 3.5-5.8 5.8 2 2 5.8-5.8L15 25Z" />
      </g>
      <path className={styles.spark} d="m16 3 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" />
    </>
  ),
  evoluir: (
    <>
      <path opacity=".68" d="m2 12 6 3 1 4 5 5v4L6 22Zm28 0-6 3-1 4-5 5v4l8-6Z" />
      <g className={styles.rank}>
        <path d="m5 14 2-6 9-5 9 5 2 6-11-6Z" />
        <path d="m16 11 5 4-5 6-5-6Z" />
        <path className={styles.facet} d="M16 11v10l-5-6Z" />
      </g>
    </>
  ),
  personalizar: (
    <>
      <path className={styles.deckLeft} opacity=".68" d="m8 7-5 3 3 16 2-1Z" />
      <path className={styles.deckRight} opacity=".68" d="m24 7 5 3-3 16-2-1Z" />
      <path fillRule="evenodd" d="M10 4h10l2 2v22H10Zm2 2v20h8V8l-2-2Z" />
      <path d="m16 9 3 6-3 7-3-7Z" />
      <path className={styles.facet} d="M16 9v13l-3-7Z" />
    </>
  ),
  battlepass: (
    <>
      <path d="M6 24h20l-2 3H8Z" />
      <g className={styles.crown}>
        <path fillRule="evenodd" d="m2 8 8 6 6-10 6 10 8-6-4 14H6Zm14 3-3 5 3 4 3-4Z" />
        <path className={styles.facet} d="m2 8 8 6-4 8Zm28 0-8 6 4 8Z" />
        <path className={styles.spark} d="m16 13 1.5 3-1.5 2-1.5-2Z" />
      </g>
    </>
  ),

  search: (
    <g className={styles.strikeLift}>
      <path fillRule="evenodd" d="M13 2 21 5 25 13 22 20 15 24 7 22 2 15 4 7ZM13 6 7 9 6 14 9 19 14 20 19 18 21 13 18 8Z" />
      <path d="m21 18 10 10-3 3-10-10Z" />
      <path className={styles.spark} d="m12 8 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" />
    </g>
  ),
  settings: (
    <g className={styles.strikeTurn}>
      <path fillRule="evenodd" d="M13 2h6l1 4 3 2 4-1 3 5-2 3v3l2 3-3 5-4-1-3 1-1 4h-6l-1-4-3-1-4 1-3-5 2-3v-3l-2-3 3-5 4 1 3-2Zm3 8-6 3v6l6 3 6-3v-6Z" />
      <path className={styles.spark} d="m16 12 4 4-4 4-4-4Z" />
    </g>
  ),
  news: (
    <g className={styles.strikeTurn}>
      <path d="M14 3h4l1 4 5 3 2 11 3 3H3l3-3 2-11 5-3Zm-2 24h8l-2 3h-4Z" />
      <path className={styles.facet} d="M16 7v15H7l3-11Z" />
      <path className={styles.spark} d="m25 3 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" />
    </g>
  ),
  shortcuts: (
    <>
      <path className={styles.strikeLift} d="M4 4h9l2 2v9H4Zm14 0h9l2 2v9H18Z" />
      <path d="M4 18h9l2 2v9H4Zm14 0h9l2 2v9H18Z" />
      <path className={styles.spark} d="m24 6 2 3-2 3-2-3Z" />
    </>
  ),
  menu: (
    <>
      <path className={styles.strikeLift} d="M4 6h25l-3 4H3Z" />
      <path d="M4 14h21l-3 4H3Zm0 8h25l-3 4H3Z" />
      <path className={styles.spark} d="m28 13 2 3-2 3-2-3Z" />
    </>
  ),
  back: (
    <g className={styles.strikeLeft}><path d="m14 5 3 3-6 6h17l-3 4H11l6 6-3 3L3 16Z" /><path className={styles.facet} d="M4 16h23l-2 2H10Z" /></g>
  ),
  entry: (
    <>
      <path d="M19 3h9l2 3v23H19v-4h7V7h-7Z" />
      <path className={styles.strikeRight} d="m12 8 9 8-9 8v-6H3v-4h9Z" />
    </>
  ),
  methodology: (
    <>
      <path d="M12 2h8v3h-8Zm3 2h2v4h-2ZM5 7l4 4-2 2-4-4Zm22 0 2 2-4 4-2-2Z" />
      <circle cx="16" cy="18" r="10.5" fill="none" stroke="currentColor" strokeWidth="2.6" />
      <path className={styles.hand} d="m16 10 2 8-2 2.5-2-2.5Z" />
      <path opacity=".7" d="M8 17h2v2H8Zm14 0h2v2h-2Zm-7 7h2v2h-2Z" />
    </>
  ),
};

export type HubEmblemId = keyof typeof insignias;

export function HubEmblem({ kind, className }: { kind: HubEmblemId; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="22"
      height="22"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      data-home-emblem={kind}
      className={cn(styles.emblem, className)}
    >
      {insignias[kind]}
    </svg>
  );
}
