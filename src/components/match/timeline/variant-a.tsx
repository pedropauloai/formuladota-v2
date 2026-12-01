"use client";

// Versão A, "cliente do Dota": o gráfico largo com as subpáginas em cima, as lutas e os objetivos no eixo do
// tempo, o cartão do instante seguindo o cursor, o minimapa ao lado e os retratos dos heróis embaixo para acender
// e comparar. O que ainda não aconteceu fica apagado no gráfico.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/v2";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { MetricTabs, PlayControls } from "./controls";
import { FightLane, Lane, ObjectiveLane, playerItems } from "./event-lane";
import { FloatingCard } from "./floating-card";
import { HeroStrip } from "./hero-strip";
import { InstantFacts } from "./instant-facts";
import { InstantMinimap } from "./instant-minimap";
import { TimeAxis, TimeFrame } from "./time-frame";
import { TimelineChart } from "./timeline-chart";
import { useTimeline } from "./use-timeline";

export function VariantA({ data }: { data: TimelineData }) {
  const t = useTranslations("linhaTempo");
  const api = useTimeline(data, "networth");
  return (
    <Panel className="flex flex-col gap-3 p-3" onKeyDown={api.onKeyDown}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MetricTabs metrics={data.metrics} api={api} />
        <PlayControls api={api} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem]">
        <TimeFrame api={api} left={48} right={10} label={t("sliderAria")} className="mt-6">
          <TimelineChart data={data} api={api} height={300} future="fade" />
          <FightLane data={data} api={api} className="mt-2" />
          <ObjectiveLane data={data} api={api} className="mt-1" />
          {api.selected.map((player) => {
            const p = data.players[player];
            return (
              <Lane
                key={player}
                api={api}
                items={playerItems(t, data, player)}
                rowHeight={18}
                className="border-t border-border-subtle/50"
                label={p?.heroIcon ? <Image src={p.heroIcon} alt={p.heroName} width={18} height={18} unoptimized className="ml-auto size-[18px] rounded-sm" /> : null}
              />
            );
          })}
          <TimeAxis />
          <FloatingCard data={data} api={api} follow={api.hovering || api.playing} />
        </TimeFrame>
        <aside className="flex flex-col gap-2">
          <InstantMinimap data={data} t={api.t} selected={api.selected} />
          <InstantFacts data={data} t={api.t} />
        </aside>
      </div>
      <HeroStrip data={data} api={api} />
    </Panel>
  );
}
