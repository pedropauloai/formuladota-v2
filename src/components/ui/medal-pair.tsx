// MedalPair: as medalhas de habilidade de um jogador com UM hover combinado. SKILL é a medalha real da
// Valve; o rank sazonal do FORMULADOTA (seasonRank) é opcional e só aparece onde a liga ainda vale (fila,
// sala). A faixa de nível (Novato a Místico) saiu da tela na progressão nova (01/12/2026): o nível fica no
// anel do avatar e no /progresso.

import {
  DotaRankMedal,
  SkillShowcase,
  RankShowcase,
  type DotaRank,
} from "@/components/ui/dota-rank-medal"
import { Tooltip } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

interface MedalPairProps {
  dotaRank: DotaRank
  /** Rank sazonal FormulaDota. Omitido = só a medalha da Valve. */
  seasonRank?: DotaRank
  /** Estrelas (1–5) da medalha SKILL Valve. Omitido = sem pips. */
  dotaStars?: number
  /** Estrelas (1–5) do rank sazonal FormulaDota. Omitido = sem pips. */
  seasonStars?: number
  /** Nº do leaderboard (#N) dentro do anel — só top 10 Imortais. */
  seasonLeaderboardNumber?: number
  /** Exibe a medalha SKILL Valve INLINE. @default true. `false`: ela fica só no hover. */
  skillInline?: boolean
  /** Tamanho repassado às medalhas. @default "md" */
  size?: "sm" | "md" | "lg" | "xl"
  /** Glow nas medalhas de topo (Imortal). @default true */
  glow?: boolean
  /** Lado onde o showcase abre. @default "top" */
  side?: "top" | "bottom" | "left" | "right"
  /** Alinhamento no eixo transversal. @default "center" */
  align?: "start" | "center" | "end"
  className?: string
}

export function MedalPair({
  dotaRank,
  seasonRank,
  dotaStars,
  seasonStars,
  seasonLeaderboardNumber,
  skillInline = true,
  size = "md",
  glow = true,
  side = "top",
  align = "center",
  className,
}: MedalPairProps) {
  return (
    <Tooltip
      content={
        <span className="block divide-y divide-border-subtle">
          {seasonRank && (
            <span className="block pb-3">
              <RankShowcase current={seasonRank} />
            </span>
          )}
          <span className={seasonRank ? "block pt-3" : "block"}>
            <SkillShowcase current={dotaRank} />
          </span>
        </span>
      }
      side={side}
      align={align}
      contentClassName="max-w-none p-3"
      className={cn("inline-flex items-center gap-1.5", className)}
    >
      {skillInline && (
        <DotaRankMedal
          rank={dotaRank}
          stars={dotaStars}
          size={size}
          tooltip={false}
          glow={glow && (dotaRank === "immortal" || dotaRank === "immortal-top-100")}
        />
      )}
      {seasonRank && (
        <DotaRankMedal
          rank={seasonRank}
          stars={seasonStars}
          leaderboardNumber={seasonLeaderboardNumber}
          variant="formuladota"
          size={size}
          tooltip={false}
          glow={
            glow &&
            (seasonRank === "immortal" ||
              seasonRank === "immortal-top-100" ||
              seasonRank === "immortal-leaderboard")
          }
        />
      )}
    </Tooltip>
  )
}
