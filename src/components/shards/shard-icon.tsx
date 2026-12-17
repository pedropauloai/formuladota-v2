// A mesma lasca no saldo, no extrato e na vitrine. Nas menores não há gradientes
// nem monograma: as três faces e o corte vermelho precisam sobreviver a 12 px.
import { useId } from "react";

interface ShardIconProps {
  size?: number;
  className?: string;
  "aria-label"?: string;
}

function Lapidacao() {
  const id = useId();
  const luz = id + "-luz";
  const metal = id + "-metal";
  return (
    <>
      <defs>
        <linearGradient id={luz} x1="0" y1="0" x2=".65" y2="1">
          <stop stopColor="#fffde1" />
          <stop offset=".27" stopColor="#ffe07b" />
          <stop offset=".51" stopColor="#fba232" />
          <stop offset=".87" stopColor="#b74917" />
          <stop offset="1" stopColor="#f99639" />
        </linearGradient>
        <linearGradient id={metal} x1="0" y1="0" x2=".3" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".42" stopColor="#fff6d0" />
          <stop offset=".6" stopColor="#efae54" />
          <stop offset="1" stopColor="#f7e8bd" />
        </linearGradient>
      </defs>
      <path fill={`url(#${luz})`} d="M30 35 65 3 73 52 42 92 24 61Z" />
      <path fill="#fff2b8" d="M31 34 65 3 46 32 28 50Z" />
      <path fill="#ffcc57" d="M65 3 73 52 60 35Z" />
      <path fill="#ffdfa8" d="M65 3 82 40 73 52Z" />
      <path fill="#b13215" d="M73 52 82 40 78 64 42 92Z" />
      <path fill="#fff8d5" d="M24 61 31 35 42 92Z" />
      <path fill="#6c230d" d="M26 59 36 37 63 33 68 54 41 79Z" opacity=".84" />
      <Marcas metal={metal} />
    </>
  );
}

function Marcas({ metal }: { metal: string }) {
  return (
    <>
      {/* O corte superior e a asa interna seguem a assinatura do F do FORMULADOTA. */}
      <path fill={`url(#${metal})`} d="M34 67 39 47Q41 39 50 39H65Q64 43 59 43H50Q45 43 44 48L41 60Q40 65 34 67Z" />
      <path fill="#ff4b32" d="M45 52Q46 47 51 47H63L61 54Q59 58 54 58H42Q43 54 48 54H54Q56 54 57 52Z" />
      <path fill="#ffb3a0" d="M45 52Q46 47 51 47H63L62 48H51Q47 48 45 52Z" />
      <path fill="none" stroke="#fff7c8" strokeWidth=".9" d="M65 3 31 35 24 61 42 92 73 52 65 3 82 40" />
      <path fill="#fffdf0" d="M31 21 32 33 44 35 32 36 31 48 30 36 18 35 30 33Z" />
    </>
  );
}

export function ShardIcon({ size = 20, className, "aria-label": label }: ShardIconProps) {
  return (
    <svg
      viewBox="0 0 96 96" width={size} height={size} className={className}
      focusable="false" aria-hidden={label ? undefined : true} role={label ? "img" : undefined}
      aria-label={label} data-shard-icon=""
    >
      <path fill="#79290f" d="M3 38 20 50 30 80 8 64Z" />
      <path fill="#ffb83c" d="M3 38 20 50 30 80Z" />
      <path fill="#f2542c" d="M68 78 92 57 87 75 55 91Z" />
      <path fill="#ffcd69" d="M68 78 92 57 55 91Z" />
      <path fill="#ffb336" d="M31 34 65 3 82 40 78 64 42 92 24 61Z" />
      <path fill="#ffefad" d="M24 61 31 34 65 3 48 44 42 92Z" />
      <path fill="#ca4717" d="M65 3 82 40 78 64 42 92 68 49Z" />
      <path fill="#ffd36e" d="M65 3 82 40 68 49Z" />
      {size >= 36 && <Lapidacao />}
    </svg>
  );
}
