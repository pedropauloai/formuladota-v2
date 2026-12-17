// Lasca do FORMULADOTA: a geometria compacta guarda o F entalhado até no extrato (12 px).
// A lapidação de vitrine só acrescenta material e reflexo, sem trocar a silhueta.
import { useId } from "react";
import styles from "./shard-icon.module.css";

interface ShardIconProps {
  size?: number;
  className?: string;
  "aria-label"?: string;
}

const SILHUETA = "M2 11.5 14.5 1 21 4.7 22 10 18.75 15.5 15 17.4 13.7 23 6.1 19.2 2 15.6Z";
const TALO = "M5.85 16.9 7.5 11.2C8.15 8.95 9.87 7.7 12.25 7.7h6.35c-.37 1.67-1.27 2.71-2.86 2.71h-3.5c-1.01 0-1.65.43-1.93 1.41l-.74 2.64c-.39 1.36-1.54 2.17-3.72 2.44Z";
const ASA = "M10.8 13.5c.41-1.1 1.21-1.73 2.5-1.73h3.48l-.54 1.76c-.38 1.15-1.29 1.93-2.68 1.93h-3.08c.33-.95.9-1.46 1.95-1.46h.85l.23-.5Z";

// As cores base seguem os tokens do cliente; as tonalidades específicas são o material do objeto.
const METAL = {
  creme: "var(--color-gold-cream, #f0e6cf)",
  claro: "var(--color-gold-bright, #e3cf9e)",
  meio: "var(--color-gold, #c8aa6e)",
  topo: "#b98d60",
  rubro: "var(--color-brand-text, #f25f57)",
  talho: "#2e1a13",
  fundo: "#631f18",
};

function Faces({ frente, verso }: { frente?: string; verso?: string }) {
  return (
    <>
      <path className={styles.shell} fill={frente ?? METAL.meio} d={SILHUETA} />
      <g className={styles.relief}>
        <path fill={METAL.creme} d="M14.5 1 13 4.4 5.65 11.8 6.1 19.2 2 15.6V11.5Z" />
        <path fill={METAL.topo} d="M14.5 1 21 4.7 22 10 18.2 10.7 18.1 6.15 13 4.4Z" />
        <path fill={verso ?? METAL.rubro} d="M18.2 10.7 22 10 18.75 15.5 15 17.4 13.7 23 13.3 17.3Z" />
      </g>
    </>
  );
}

function MarcaEntalhada({ polida = false }: { polida?: boolean }) {
  return (
    <>
      {polida && (
        <path className={styles.relief} fill={METAL.creme} opacity=".72" d={TALO + ASA} transform="translate(.08 .24)" />
      )}
      <g className={styles.mark} data-shard-stamp="">
        <path fill={METAL.talho} d={TALO} />
        <path fill={METAL.fundo} d={ASA} />
      </g>
    </>
  );
}

function Relevo() {
  const id = useId();
  const frente = `${id}-frente`;
  const verso = `${id}-verso`;
  return (
    <>
      <defs>
        <linearGradient id={frente} gradientUnits="userSpaceOnUse" x1="5" y1="5" x2="19" y2="22">
          <stop stopColor={METAL.creme} />
          <stop offset=".23" stopColor="#d3a567" />
          <stop offset=".47" stopColor={METAL.claro} />
          <stop offset=".67" stopColor="#dbb67c" />
          <stop offset="1" stopColor="#8b5239" />
        </linearGradient>
        <linearGradient id={verso} gradientUnits="userSpaceOnUse" x1="21" y1="10" x2="13.3" y2="23">
          <stop stopColor="#ffd49b" />
          <stop offset=".24" stopColor={METAL.rubro} />
          <stop offset=".55" stopColor="#b43d2b" />
          <stop offset=".67" stopColor="#e47349" />
          <stop offset="1" stopColor="#752e20" />
        </linearGradient>
      </defs>
      <Faces frente={`url(#${frente})`} verso={`url(#${verso})`} />
      <g className={styles.relief}>
        <path fill={METAL.claro} opacity=".7" d="M2 11.5 14.5 1 21 4.7 14.6 1.7 2.7 11.7 2.65 15.28 6.1 19.2 2 15.6Z" />
        <path fill="#64462f" opacity=".38" d="M5.65 15.5 13.3 17.3 13.7 23 6.1 19.2Z" />
        <path fill="none" stroke="#ffe5b4" strokeWidth=".23" strokeLinejoin="round" d="M8.3 19.12 10.6 20.2 11.8 20.12 13.48 21 M16.28 3.31 18.19 4.25 18.72 5.12 19.85 5.8" opacity=".65" />
        <path fill="none" stroke={METAL.creme} strokeWidth=".18" d="M18.72 10.81 21.55 10.32 19.23 14.38 M3.38 10.7 9 5.94" />
      </g>
      <MarcaEntalhada polida />
    </>
  );
}

export function ShardIcon({ size = 20, className, "aria-label": label }: ShardIconProps) {
  const classe = className ? `${styles.icon} ${className}` : styles.icon;
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} className={classe}
      focusable="false" aria-hidden={label ? undefined : true} role={label ? "img" : undefined}
      aria-label={label} data-shard-icon=""
    >
      {size >= 32 ? <Relevo /> : <><Faces /><MarcaEntalhada /></>}
    </svg>
  );
}
