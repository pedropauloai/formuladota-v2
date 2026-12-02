"use client";

// A aba Gráficos: um gráfico só com as subpáginas em cima, o tempo no mouse (passar mostra, clicar e arrastar fixa),
// tocar e as setas, as paradas no box marcadas nas linhas, as lutas e os objetivos no eixo do tempo e o cartão do
// instante seguindo o cursor. Embaixo, os retratos dos heróis para pôr em foco e comparar. Ao lado, o minimapa grande
// do instante, com os 10 heróis andando quando a reprodução do STRATZ chega, a tela cheia dele e o box de quem está em
// foco.

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { Maximize2 } from "lucide-react";
import { Panel, plate } from "@/components/v2";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { DETAIL_LIMIT } from "@/lib/dota/timeline/selection";
import { metricsWithReplay } from "@/lib/dota/timeline/with-replay";
import { cn } from "@/lib/utils";
import { BoxSummary } from "./box-summary";
import { MetricTabs, PlayControls } from "./controls";
import { FightLane, ObjectiveLane } from "./event-lane";
import { FloatingCard } from "./floating-card";
import { HeroStrip } from "./hero-strip";
import { InstantFacts } from "./instant-facts";
import { InstantMinimap } from "./instant-minimap";
import { MapLegend } from "./map-legend";
import { MinimapFullscreen } from "./minimap-fullscreen";
import { PlayerLane } from "./player-lane";
import { ReplayChart, isReplayMetric } from "./replay-charts";
import { StratzCredit } from "./stratz-credit";
import { TimeAxis, TimeFrame } from "./time-frame";
import { AdvantageLegend, TimelineChart } from "./timeline-chart";
import { useTimelineWithReplay } from "./use-replay";
import { useTimeline } from "./use-timeline";

// Cabe tudo numa tela de 1920x1080 sem rolar, com dois heróis em foco e o minimapa de 460 px ao lado.
const CHART_HEIGHT = 276;

/** Por cima do mapa, nas bordas escuras da imagem: o botão da tela cheia no canto e o crédito do STRATZ embaixo. */
function MapOverlay({ data, onFullscreen }: { data: TimelineData; onFullscreen: () => void }) {
  const t = useTranslations("linhaTempo");
  return (
    <>
      <button
        type="button"
        onClick={onFullscreen}
        aria-label={t("fullscreen")}
        title={t("fullscreen")}
        className={cn(plate({ kind: "ghost", small: true }), "absolute right-1.5 top-1.5 min-h-8 min-w-8 bg-bg-deep/80 px-0")}
      >
        <Maximize2 size={14} aria-hidden="true" />
      </button>
      {data.replay && <StratzCredit matchId={data.matchId} className="absolute bottom-0.5 left-2 text-[0.68rem] text-text-muted" />}
      <MapLegend />
    </>
  );
}

export function TimelinePanel({ data: base, replayUrl }: { data: TimelineData; replayUrl: string | null }) {
  const t = useTranslations("linhaTempo");
  const data = useTimelineWithReplay(base, replayUrl);
  const api = useTimeline(data, "networth");
  const [fullscreen, setFullscreen] = useState(false);
  const closeFullscreen = useCallback(() => setFullscreen(false), []);
  return (
    <Panel className="flex flex-col gap-2.5 p-3" onKeyDown={api.onKeyDown}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MetricTabs metrics={metricsWithReplay(data.metrics, data.replay)} api={api} />
        <PlayControls api={api} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_28.75rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <TimeFrame api={api} left={48} right={10} label={t("sliderAria")} className="mt-6">
            {isReplayMetric(api.metric) ? (
              <ReplayChart data={data} api={api} height={CHART_HEIGHT} />
            ) : (
              <TimelineChart data={data} api={api} height={CHART_HEIGHT} future="fade" stops />
            )}
            {api.metric === "advantage" && <AdvantageLegend />}
            <FightLane data={data} api={api} className="mt-2" />
            <ObjectiveLane data={data} api={api} className="mt-1" />
            {api.selected.slice(0, DETAIL_LIMIT).map((player) => (
              <PlayerLane key={player} data={data} api={api} player={player} />
            ))}
            <TimeAxis api={api} />
            <FloatingCard data={data} api={api} follow={api.hovering || api.playing} />
          </TimeFrame>
          <HeroStrip data={data} api={api} />
        </div>
        <aside className="flex flex-col gap-1.5">
          <InstantMinimap data={data} t={api.t} selected={api.selected}>
            <MapOverlay data={data} onFullscreen={() => setFullscreen(true)} />
          </InstantMinimap>
          <InstantFacts data={data} t={api.t} />
          <BoxSummary data={data} api={api} />
        </aside>
      </div>
      {fullscreen && <MinimapFullscreen data={data} api={api} onClose={closeFullscreen} />}
    </Panel>
  );
}
