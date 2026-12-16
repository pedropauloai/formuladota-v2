import { useId } from "react";
import { useTranslations } from "next-intl";
import type { BadgeAsset } from "@/lib/cosmetics";

export function gravuraDoSelo(asset: BadgeAsset | null | undefined) {
  if (asset?.icon === "GraduationCap" && asset.color === "bronze") return "doutrinado";
  if (asset?.icon === "Sparkles" && asset.color === "brand") return "mistico";
  return null;
}

/** Selos do inventário, distintos dos de temporada, da medalha e do Battle Pass. */
export function SeloEquipado({ asset, decorativo = false }: { asset?: BadgeAsset | null; decorativo?: boolean }) {
  const t = useTranslations("colecao");
  const id = useId();
  const selo = gravuraDoSelo(asset);
  if (!selo) return null;
  const metal = `url(#${id})`;
  const mistico = selo === "mistico";

  return (
    <svg viewBox="0 0 64 64" width="30" height="30" className="shrink-0"
      data-selo-colecao={selo} role={decorativo ? undefined : "img"}
      aria-label={decorativo ? undefined : t(selo === "mistico" ? "badgeMystic" : "badgeInitiated")}
      aria-hidden={decorativo || undefined} focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1=".15" x2=".9" y2=".8">
          <stop stopColor="var(--color-gold-cream)" />
          <stop offset=".27" stopColor="var(--color-gold-muted)" />
          <stop offset=".52" stopColor="var(--color-gold-bright)" />
          <stop offset="1" stopColor="var(--color-gold-muted)" />
        </linearGradient>
      </defs>
      {mistico ? <Brasa metal={metal} /> : <Doutrina metal={metal} />}
    </svg>
  );
}

function Doutrina({ metal }: { metal: string }) {
  return <>
    <path d="M32 4 54 14V40L32 60 10 40V14Z" fill={metal} />
    <path d="M32 9 50 17V39L32 55 14 39V17Z" fill="#271e1a" stroke="var(--color-gold-muted)" />
    <path d="M18 21c6-3 10-1 14 3 4-4 8-6 14-3v17c-5-2-9-1-14 3-5-4-9-5-14-3Z" fill={metal} />
    <path d="M32 24v17m-11-13c3-1 6 0 8 2m6 0c2-2 5-3 8-2m-22 5c3-1 6 0 8 2m6 0c2-2 5-3 8-2" stroke="#4a321b" strokeWidth="1.45" fill="none" />
    <path d="M32 44 36 48 32 53 28 48Z" fill="var(--color-gold-cream)" />
  </>;
}

function Brasa({ metal }: { metal: string }) {
  return <>
    <path d="m32 1 9 12 13 3v10l8 7-11 6-3 11-10 3-6 10-6-10-10-3-3-11-11-6 8-7V16l13-3Z" fill={metal} />
    <path d="m32 7 9 12 8 3v7l6 4-8 4-4 9-7 3-4 7-4-7-7-3-4-9-8-4 6-4v-7l8-3Z" fill="#211820" />
    <path d="M32 12 48 32 32 50 16 32Z" fill={metal} />
    <path d="M32 17 43 32 32 45 21 32Z" fill="#901a26" />
    <path d="M32 17v15H21Zm0 15 11 0-11 13Z" fill="#e3584e" />
    <path d="M32 16l2 11 9 5-9 1-2 10-2-10-8-1 8-5Z" fill="var(--color-gold-cream)" />
  </>;
}
