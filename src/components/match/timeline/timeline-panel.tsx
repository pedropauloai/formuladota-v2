// A aba Gráficos: SÓ os gráficos e as curvas (ouro, XP, patrimônio, LH, dano,
// cura, vantagem, nível, chance de vitória) — um gráfico só com as subpáginas
// em cima, o tempo no mouse (passar mostra, clicar e arrastar fixa), tocar e
// as setas, as paradas no box marcadas nas linhas, as lutas e os objetivos no
// eixo do tempo e o cartão do instante seguindo o cursor. Embaixo, os retratos
// dos heróis para pôr em foco e comparar, e o box de quem está em foco.
//
// O mapa + a timeline vivem SÓ na página dedicada de replay
// (/partida/historico/<id>/replay, ReplayView): nada duplicado entre Gráficos
// e replay. Esta é a versão só-gráficos do TimelinePanel — o modo "replay",
// o 3D, o minimapa e a tela cheia dele mudaram para ReplayView.

"use client";

import { useTranslations } from "next-intl";
import { Panel } from "@/components/v2";
import { DETAIL_LIMIT } from "@/lib/dota/timeline/selection";
import { metricsWithReplay } from "@/lib/dota/timeline/with-replay";
import { BoxSummary } from "./box-summary";
import { MetricTabs, PlayControls } from "./controls";
import { FightLane, ObjectiveLane } from "./event-lane";
import { FloatingCard } from "./floating-card";
import { HeroStrip } from "./hero-strip";
import { PlayerLane } from "./player-lane";
import { ReplayChart, isReplayMetric } from "./replay-charts";
import { TimeAxis, TimeFrame } from "./time-frame";
import { AdvantageLegend, TimelineChart } from "./timeline-chart";
import { useTimelineSession } from "./timeline-session";

// Cabe tudo numa tela de 1920x1080 sem rolar, com dois heróis em foco.
const CHART_HEIGHT = 276;

export function TimelinePanel() {
  const t = useTranslations("linhaTempo");
  const { data, api } = useTimelineSession();
  return (
    <Panel className="flex flex-col gap-2.5 p-3" onKeyDown={api.onKeyDown}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MetricTabs metrics={metricsWithReplay(data.metrics, data.replay)} api={api} />
        <div className="flex flex-wrap items-center gap-2">
          <PlayControls api={api} />
        </div>
      </div>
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
        <BoxSummary data={data} api={api} />
      </div>
    </Panel>
  );
}
