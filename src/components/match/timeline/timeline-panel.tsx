"use client";

// A aba Gráficos: um gráfico só com as subpáginas em cima, o tempo no mouse (passar mostra, clicar e arrastar fixa),
// tocar e as setas, as paradas no box marcadas nas linhas, as lutas e os objetivos no eixo do tempo e o cartão do
// instante seguindo o cursor. Ao lado, o minimapa do instante e, com herói em foco, o preço das mortes dele. Embaixo,
// os retratos dos heróis para pôr em foco e comparar.

import { useTranslations } from "next-intl";
import { Panel } from "@/components/v2";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { BoxSummary } from "./box-summary";
import { MetricTabs, PlayControls } from "./controls";
import { FightLane, ObjectiveLane } from "./event-lane";
import { FloatingCard } from "./floating-card";
import { HeroStrip } from "./hero-strip";
import { InstantFacts } from "./instant-facts";
import { InstantMinimap } from "./instant-minimap";
import { PlayerLane } from "./player-lane";
import { TimeAxis, TimeFrame } from "./time-frame";
import { AdvantageLegend, TimelineChart } from "./timeline-chart";
import { isTeamMetric } from "@/lib/dota/timeline/instant";
import { useTimeline } from "./use-timeline";

// Cabe tudo numa tela de 1920x1080 sem rolar, com dois heróis em foco.
const CHART_HEIGHT = 262;

export function TimelinePanel({ data }: { data: TimelineData }) {
  const t = useTranslations("linhaTempo");
  const api = useTimeline(data, "networth");
  return (
    <Panel className="flex flex-col gap-2.5 p-3" onKeyDown={api.onKeyDown}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MetricTabs metrics={data.metrics} api={api} />
        <PlayControls api={api} />
      </div>
      {/* Os retratos ficam embaixo do gráfico, e a coluna do minimapa desce ao lado dos dois: cabe sem rolar. */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <TimeFrame api={api} left={48} right={10} label={t("sliderAria")} className="mt-6">
            <TimelineChart data={data} api={api} height={CHART_HEIGHT} future="fade" stops />
            {isTeamMetric(api.metric) && <AdvantageLegend />}
            <FightLane data={data} api={api} className="mt-2" />
            <ObjectiveLane data={data} api={api} className="mt-1" />
            {api.selected.map((player) => (
              <PlayerLane key={player} data={data} api={api} player={player} />
            ))}
            <TimeAxis />
            <FloatingCard data={data} api={api} follow={api.hovering || api.playing} />
          </TimeFrame>
          <HeroStrip data={data} api={api} />
        </div>
        <aside className="flex flex-col gap-1.5">
          <InstantMinimap data={data} t={api.t} selected={api.selected} />
          <InstantFacts data={data} t={api.t} />
          <BoxSummary data={data} api={api} />
        </aside>
      </div>
    </Panel>
  );
}
