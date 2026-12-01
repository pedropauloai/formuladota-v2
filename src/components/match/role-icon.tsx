// Ícone da posição (1 a 5) que o jogador fez na partida: 1 a 3 são core, 4 e 5 são suporte.

import Image from "next/image";

// Rótulo de reserva para quem usa o ícone fora do placar sem passar o texto traduzido.
const POSITION_LABEL: Record<number, string> = {
  1: "Posição 1 (safelane / carry)",
  2: "Posição 2 (meio)",
  3: "Posição 3 (offlane)",
  4: "Posição 4 (suporte)",
  5: "Posição 5 (suporte dedicado)",
};

export function RoleIcon({
  slot,
  className = "",
  size = 16,
  label,
}: {
  slot: number;
  className?: string;
  size?: number;
  /** Rótulo (alt e title) já traduzido. */
  label?: string;
}) {
  const s = Math.min(5, Math.max(1, slot));
  const text = label ?? POSITION_LABEL[s] ?? `Posição ${s}`;
  return (
    <Image
      src={`/dota/positions/pos-${s}.png`}
      alt={text}
      title={text}
      width={size}
      height={size}
      unoptimized
      className={`shrink-0 object-contain ${className}`}
    />
  );
}
