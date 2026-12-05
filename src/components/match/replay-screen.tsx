// A tela da página dedicada de replay: o invólucro da partida (o mesmo
// MatchFrame do placar), o voltar para a partida e a sessão da linha do
// tempo — um STRATZ fetch, um relógio e um foco por partida, como na aba.
// Sem paywall: a página abre para todo mundo; o 3D segue a liberação da
// partida (showReplay3D) e o 2D nunca é trancado.

"use client";

import { useTranslations } from "next-intl";
import { MatchFrame } from "@/components/match/match-screen";
import { PageTitle } from "@/components/match/match-history-header";
import type { MatchData } from "@/components/match/match-panels";
import { TimelineSession } from "@/components/match/timeline/timeline-session";
import { ReplayView } from "@/components/match/timeline/replay-view";

export function ReplayScreen({ data, initialT, initialHero, showReplay3D, backHref }: {
  data: MatchData;
  initialT: number | null;
  initialHero: number | null;
  showReplay3D: boolean;
  backHref: string;
}) {
  const t = useTranslations("scoreboard");
  const timeline = data.timeline;
  if (!timeline) return null;
  return (
    <MatchFrame radiantWin={data.radiantWin}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <PageTitle label={t("tabReplay")} backHref={backHref} backLabel={t("histBack")} />
        <span className="font-body text-sm text-text-muted">
          {t("replayMatchId", { id: data.dotaMatchId })}
        </span>
      </header>
      <TimelineSession
        base={timeline}
        url={data.replay ?? null}
        firstView="replay"
        active
        initialT={initialT ?? undefined}
        initialSelected={initialHero !== null ? [initialHero] : undefined}
      >
        <ReplayView showReplay3D={showReplay3D} />
      </TimelineSession>
    </MatchFrame>
  );
}
