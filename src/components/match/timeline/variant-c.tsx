"use client";

// Versão C, "corrida de patrimônio" (o método do PPA): as linhas correm até o instante, com o herói na ponta de
// cada uma e as paradas no box marcadas no caminho (com o preço de quem está em foco); ao lado, a torre de
// posições; embaixo, quanto cada parada custou e o minimapa do instante. Tocar faz a corrida acontecer de novo.

import { useTranslations } from "next-intl";
import { Panel } from "@/components/v2";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { BoxStops } from "./box-stops";
import { MetricTabs, PlayControls } from "./controls";
import { ObjectiveLane } from "./event-lane";
import { InstantFacts } from "./instant-facts";
import { InstantMinimap } from "./instant-minimap";
import { RaceTower } from "./race-tower";
import { TimeAxis, TimeFrame } from "./time-frame";
import { TimelineChart } from "./timeline-chart";
import { useTimeline } from "./use-timeline";

export function VariantC({ data }: { data: TimelineData }) {
  const t = useTranslations("linhaTempo");
  const api = useTimeline(data, "networth");
  return (
    <div className="flex flex-col gap-3" onKeyDown={api.onKeyDown}>
      <Panel className="flex flex-col gap-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <MetricTabs metrics={data.metrics} api={api} />
          <PlayControls api={api} />
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_23rem]">
          <TimeFrame api={api} left={48} right={36} label={t("sliderAria")} className="mt-6">
            <TimelineChart data={data} api={api} height={360} future="hide" heads stops />
            <ObjectiveLane data={data} api={api} className="mt-2" />
            <TimeAxis />
          </TimeFrame>
          <div className="flex flex-col gap-2">
            <RaceTower data={data} api={api} />
            <InstantFacts data={data} t={api.t} className="px-1" />
          </div>
        </div>
      </Panel>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_17.5rem]">
        <Panel className="p-3">
          <BoxStops data={data} api={api} />
        </Panel>
        <Panel className="p-2">
          <InstantMinimap data={data} t={api.t} selected={api.selected} />
        </Panel>
      </div>
    </div>
  );
}
