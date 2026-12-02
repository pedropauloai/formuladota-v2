// ValveCredential: o link da conta no STRATZ (ícone da Steam), com a medalha da Valve opcional num chip
// pequeno. Desde 01/12/2026 a medalha da Valve é a medalha do perfil (entre a foto e o nome), então o
// cabeçalho usa só o link, sem a medalha repetida.
//
// Server Component (Tooltip/DotaRankMedal são consumíveis daqui).

import { DotaRankMedal, type DotaRank } from "@/components/ui/dota-rank-medal"
import { Tooltip } from "@/components/ui/tooltip"
import { SteamIcon } from "@/components/profile/social-icons-row"
import { cn } from "@/lib/utils"

export function ValveCredential({
  rank,
  stars,
  stratzHref,
  stratzLabel,
  size = "sm",
  className,
}: {
  /** Medalha no chip; omitida, fica só o link. */
  rank?: DotaRank
  /** Estrelas (1–5) da medalha Valve. */
  stars?: number
  /** Link pro perfil no STRATZ (quando há Steam vinculada). */
  stratzHref?: string
  /** Texto do tooltip (i18n vem do caller). @default nenhum */
  stratzLabel?: string
  size?: "sm" | "md"
  className?: string
}) {
  // Chip discreto: medalha pequena e rebaixada (opacidade + leve dessaturação),
  // que acende no hover. A Steam/STRATZ ao lado deixa claro que é "dado da conta".
  const chip = (
    <span
      className={cn(
        "inline-flex items-center gap-1 opacity-70 grayscale-[0.2] transition-all hover:opacity-100 hover:grayscale-0",
        className
      )}
    >
      {rank && <DotaRankMedal rank={rank} stars={stars} variant="valve" size={size} tooltip={false} />}
      <SteamIcon size={14} className="text-text-muted" />
    </span>
  )

  if (stratzHref) {
    return (
      <Tooltip content={stratzLabel ?? "STRATZ"} side="bottom" focusable={false}>
        <a href={stratzHref} target="_blank" rel="noopener noreferrer" aria-label={stratzLabel}>
          {chip}
        </a>
      </Tooltip>
    )
  }
  return stratzLabel ? (
    <Tooltip content={stratzLabel} side="bottom" focusable={false}>
      {chip}
    </Tooltip>
  ) : (
    chip
  )
}
