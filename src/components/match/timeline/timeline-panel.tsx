"use client";

// A aba Gráficos: um gráfico só com as subpáginas em cima, o tempo no mouse (passar mostra, clicar e arrastar fixa),
// tocar e as setas, as paradas no box marcadas nas linhas, as lutas e os objetivos no eixo do tempo e o cartão do
// instante seguindo o cursor. Embaixo, os retratos dos heróis para pôr em foco e comparar. Ao lado, o minimapa grande
// do instante, com os 10 heróis andando quando a reprodução do STRATZ chega, a tela cheia dele e o box de quem está em
// foco.

import { Component, lazy, Suspense, useCallback, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Maximize2 } from "lucide-react";
import { Panel, plate } from "@/components/v2";
import { clock } from "@/lib/dota/timeline/instant";
import { nextFightStart } from "@/lib/dota/timeline/replay-navigation";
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
import { ReplayGraphOverlay } from "./replay-graph-overlay";
import { ReplayChart, isReplayMetric } from "./replay-charts";
import { StratzCredit } from "./stratz-credit";
import { TimeAxis, TimeFrame } from "./time-frame";
import { AdvantageLegend, TimelineChart } from "./timeline-chart";
import { useTimelineSession } from "./timeline-session";

// Cabe tudo numa tela de 1920x1080 sem rolar, com dois heróis em foco e o minimapa de 460 px ao lado.
const CHART_HEIGHT = 276;

// No WebGL, replay packs or model manifests until the viewer chooses 3D.
const ReplayScene = lazy(() => import("./replay-3d/scene"));
class ReplayImportBoundary extends Component<{ onFailure: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch() { this.props.onFailure(); }
  override render() { return this.state.failed ? null : this.props.children; }
}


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

export function TimelinePanel({ mode = "graphs", showReplay3D = false }: {
  mode?: "graphs" | "replay"; showReplay3D?: boolean;
}) {
  const t = useTranslations("linhaTempo");
  const { data, api } = useTimelineSession();
  const replayMode = mode === "replay";
  const nextFight = nextFightStart(data.fights, api.t);
  const [showOverlay, setShowOverlay] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [use3d, setUse3d] = useState(false);
  const [failed3d, setFailed3d] = useState(false);
  const has3d = replayMode && showReplay3D;
  const hasOverlay = replayMode && (data.advantage.gold.length > 1 || data.advantage.xp.length > 1);
  const overlay = hasOverlay && showOverlay
    ? <ReplayGraphOverlay data={data} api={api} onClose={() => setShowOverlay(false)} />
    : null;
  const { setSpeed } = api;
  const close3D = useCallback(() => { setUse3d(false); setSpeed(1); }, [setSpeed]);
  const fail3D = useCallback(() => { setFailed3d(true); close3D(); }, [close3D]);
  const closeFullscreen = useCallback(() => setFullscreen(false), []);
  return (
    <Panel className="flex flex-col gap-2.5 p-3" onKeyDown={api.onKeyDown}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!replayMode && <MetricTabs metrics={metricsWithReplay(data.metrics, data.replay)} api={api} />}
        <div className="flex flex-wrap items-center gap-2">
          <PlayControls api={api} />
          {replayMode && <select className="rounded border border-border-subtle bg-bg-elevated px-2 py-1.5 text-sm" aria-label={t("replaySpeed")} value={api.speed} onChange={(event) => api.setSpeed(Number(event.target.value))}>
            {[0.5, 1, 2, 4, 8, 16, 60].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
          </select>}
          {hasOverlay && <button type="button" aria-pressed={showOverlay} onClick={() => setShowOverlay(!showOverlay)} className={cn(plate({ kind: "ghost", small: true }), "min-h-9")}>{t("replayOverlay")}</button>}
          {nextFight !== null && <button type="button" onClick={() => api.pin(nextFight)} className={cn(plate({ kind: "ghost", small: true }), "min-h-9")}>{t("nextFight")}</button>}
        </div>
      </div>
      <div className={cn("grid grid-cols-1 gap-4", replayMode ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" : "xl:grid-cols-[minmax(0,1fr)_28.75rem]")}>
        <div className={cn("flex min-w-0 flex-col gap-3", replayMode && "order-last xl:order-none")}>
          {replayMode && <input type="range" min={0} max={api.end} value={Math.round(api.t)} onChange={(event) => api.pin(Number(event.target.value))} aria-label={t("sliderAria")} aria-valuetext={clock(api.t)} className="w-full accent-gold-bright" />}
          <TimeFrame api={api} left={48} right={10} label={t("sliderAria")} hideSlider={replayMode} className="mt-6">
            {!replayMode && (isReplayMetric(api.metric) ? (
              <ReplayChart data={data} api={api} height={CHART_HEIGHT} />
            ) : (
              <TimelineChart data={data} api={api} height={CHART_HEIGHT} future="fade" stops />
            ))}
            {!replayMode && api.metric === "advantage" && <AdvantageLegend />}
            <FightLane data={data} api={api} className="mt-2" />
            <ObjectiveLane data={data} api={api} className="mt-1" />
            {!replayMode && api.selected.slice(0, DETAIL_LIMIT).map((player) => (
              <PlayerLane key={player} data={data} api={api} player={player} />
            ))}
            <TimeAxis api={api} />
            {!replayMode && <FloatingCard data={data} api={api} follow={api.hovering || api.playing} />}
          </TimeFrame>
          <HeroStrip data={data} api={api} />
        </div>
        <aside className="flex min-w-0 flex-col gap-1.5">
          {has3d && use3d ? (
            <ReplayImportBoundary onFailure={fail3D}>
              <Suspense fallback={<p role="status" className="p-4 text-sm">{t("loading3D")} <button type="button" onClick={close3D}>{t("back2D")}</button></p>}>
                <ReplayScene matchId={data.matchId} api={api} onBack={close3D} onFailure={fail3D} overlay={overlay} />
              </Suspense>
            </ReplayImportBoundary>
          ) : (
            <InstantMinimap data={data} t={api.t} selected={api.selected} interactive>
              <MapOverlay data={data} onFullscreen={() => setFullscreen(true)} />
              {overlay}
              {has3d && <button type="button" title={t("open3D")} className={cn(plate({ kind: "ghost", small: true }), "absolute left-1.5 top-1.5 bg-bg-deep/80")} onClick={() => { setFailed3d(false); setSpeed(1); setUse3d(true); }}>3D</button>}
            </InstantMinimap>
          )}
          {failed3d && <p role="status" className="text-xs text-text-muted">{t("failed3D")}</p>}
          {has3d && use3d && <p className="text-xs text-text-muted">{t.rich("credits3D", { oldgrowth: (chunks) => <a href="https://github.com/sikleq/Oldgrowth">{chunks}</a>, d2edge: (chunks) => <a href="https://github.com/naps000/dota-edge-replay">{chunks}</a> })}</p>}
          <InstantFacts data={data} t={api.t} />
          {!replayMode && <BoxSummary data={data} api={api} />}
        </aside>
      </div>
      {fullscreen && <MinimapFullscreen data={data} api={api} onClose={closeFullscreen} />}
    </Panel>
  );
}
