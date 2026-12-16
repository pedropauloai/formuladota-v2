import { useId } from "react";
import { SeloFormacao } from "@/components/profile/assinatura-social";
import { novasGravuras } from "./novas-gravuras";

export type Selo = "formacao" | "olho" | "juntos" | keyof typeof novasGravuras;

export function Gravura({ tipo, rotulo }: { tipo: Selo; rotulo: string }) {
  const id = useId();
  if (tipo === "formacao") return <SeloFormacao rotulo={rotulo} />;
  const Nova = tipo === "olho" || tipo === "juntos" ? null : novasGravuras[tipo];
  const metal = `url(#${id})`;
  return (
    <svg viewBox="0 0 104 104" role="img" aria-label={rotulo} width="1.5em" height="1.5em">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".3" y2="1">
          <stop stopColor="var(--color-gold-cream)" />
          <stop offset=".35" stopColor="var(--color-gold)" />
          <stop offset=".6" stopColor="var(--color-gold-muted)" />
          <stop offset=".83" stopColor="var(--color-gold-cream)" />
          <stop offset="1" stopColor="var(--color-metal-bronze, var(--color-gold-muted))" />
        </linearGradient>
      </defs>
      {Nova ? <Nova metal={metal} /> : tipo === "olho" ? <>
        <path d="M6 52 29 32 52 10 77 32 98 52 73 75 52 95 26 71Z" fill="#062831" stroke={metal} strokeWidth="3" />
        <path d="M8 52Q51 4 96 52Q52 98 8 52Z" fill={metal} />
        <path d="M16 52Q52 17 88 52Q52 86 16 52Z" fill="#122128" />
        <circle cx="52" cy="52" r="16" fill="#22b8aa" />
        <path d="M52 37 66 52 52 67 38 52Z" fill="#91ffdd" />
        <path d="M52 37 58 52 52 67 46 52Z" fill="#162233" />
        <path d="M52 12 57 22 52 27 47 22ZM52 78 57 83 52 91 47 83Z" fill={metal} />
        <path d="M51 41 47 48 40 49 46 52 48 58 51 51 57 48 52 47Z" fill="white" />
      </> : [0, 180].map((giro) => (
        <g key={giro} transform={`rotate(${giro} 52 52)`}>
          <path d="M4 52 31 14 53 14 78 47 68 60 44 30 38 30 21 52 38 75 43 75 53 89 31 89Z" fill={metal} stroke="var(--color-bg-deep)" strokeWidth="2" />
          <path d="M11 52 34 20 49 20 41 24 35 24 17 52 35 80 45 80 48 84 34 84Z" fill={giro ? "var(--color-brand-primary)" : "#0c5d75"} />
          <path d="M17 52 35 24 43 24 27 50 34 70Z" fill="var(--color-text-display)" opacity=".48" />
          <path d="M43 38 56 55 47 66 33 49Z" fill={giro ? "#86fade" : "var(--color-brand-text)"} stroke={metal} strokeWidth="2" />
        </g>
      ))}
    </svg>
  );
}
