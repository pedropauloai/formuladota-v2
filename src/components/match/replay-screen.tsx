// A tela da página dedicada de replay: o invólucro da partida (o mesmo
// MatchFrame do placar), o voltar para a partida e a sessão da linha do
// tempo — um STRATZ fetch, um relógio e um foco por partida, como na aba.
// Sem paywall: a página abre para todo mundo; o 3D segue a liberação da
// partida (showReplay3D) e o 2D nunca é trancado.

"use client";

import { lazy, Suspense } from "react";
import type { MomentoDoRelatorio } from "@/lib/analise/relatorio/replay";
import { useTranslations } from "next-intl";
import { FileText } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { PAGINA_RELATORIO } from "@/lib/analise/retorno-relatorio";
import { plate } from "@/components/v2";
import { cn } from "@/lib/utils";
import { MatchFrame } from "@/components/match/match-screen";
import { PageTitle } from "@/components/match/match-history-header";
import type { MatchData } from "@/components/match/match-panels";
import { TimelineSession } from "@/components/match/timeline/timeline-session";
import { ReplayView } from "@/components/match/timeline/replay-view";

// O painel de análise só é baixado na amostra. A página comum mantém seu próprio visualizador.
const SessaoDoRelatorio = lazy(async () => ({ default: (await import("@/components/minhas-partidas/replay")).SessaoDoRelatorio }));

export function ReplayScreen({ data, initialT, initialHero, showReplay3D, backHref, momentos, showOwnReport = false }: {
  momentos?: MomentoDoRelatorio[];
  showOwnReport?: boolean;
  data: Pick<MatchData, "timeline" | "replay" | "radiantWin" | "dotaMatchId">;
  initialT: number | null;
  initialHero: number | null;
  showReplay3D: boolean;
  backHref: string;
}) {
  const t = useTranslations("scoreboard");
  const r = useTranslations("minhasPartidas");
  const timeline = data.timeline;
  if (!timeline) return null;
  return (
    <MatchFrame radiantWin={data.radiantWin} report={!!momentos}>
      <header className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", momentos && "min-h-14 border-b border-border-subtle px-1 pt-2 pb-1")}>
        {momentos ? (
          <h1 className="font-display-condensed text-2xl uppercase leading-none tracking-wide text-text-display md:text-3xl">{r("replayReport")}</h1>
        ) : (
          <PageTitle label={t("tabReplay")} backHref={backHref} backLabel={t("histBack")} />
        )}
        <span className="font-body text-sm text-text-muted">
          {t("replayMatchId", { id: data.dotaMatchId })}
        </span>
        {showOwnReport && momentos && initialHero !== null && (
          <Link href={PAGINA_RELATORIO} prefetch={false} className={cn(plate({ kind: "ghost", small: true }), "min-h-11 gap-2 sm:ml-auto")} data-report-own-link="">
            <FileText size={16} aria-hidden="true" /> {r("replayMine")}
          </Link>
        )}
      </header>
      {momentos && initialHero !== null ? (
        // Mantenha o relógio dentro da mesma fronteira do painel: o DETL pode
        // chegar antes do chunk do painel e mudar o HTML ainda não hidratado.
        <Suspense fallback={<p role="status">{r("replayCarregando")}</p>}>
          <SessaoDoRelatorio key={timeline.matchId} base={timeline} url={data.replay ?? null} initialT={initialT ?? undefined}
            focus={initialHero} moments={momentos} ready3d={showReplay3D} sample />
        </Suspense>
      ) : (
        <TimelineSession base={timeline} url={data.replay ?? null} firstView="replay" active
          initialT={initialT ?? undefined} initialSelected={initialHero !== null ? [initialHero] : undefined}>
          <ReplayView showReplay3D={showReplay3D} />
        </TimelineSession>
      )}
    </MatchFrame>
  );
}
