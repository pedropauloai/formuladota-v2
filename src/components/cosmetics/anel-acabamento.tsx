import type { RingAsset } from "@/lib/cosmetics";

export function ligaDoAnel(anel: RingAsset | null | undefined): string | undefined {
  if (anel?.kind === "effect") return anel.effect;
  if (anel?.kind === "tier") return anel.tier;
  return undefined;
}

/** Metal sobre a barra de XP existente, sem canvas ou animação nova. */
export function MetalDoAnel({ id, base }: { id: string; base: string }) {
  return (
    <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
      <stop stopColor={base} />
      <stop offset=".24" stopColor={base} />
      <stop offset=".49" stopColor="var(--color-text-display)" stopOpacity=".9" />
      <stop offset=".67" stopColor={base} />
      <stop offset="1" stopColor="var(--color-text-display)" stopOpacity=".72" />
    </linearGradient>
  );
}
