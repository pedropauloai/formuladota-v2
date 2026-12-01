"use client";

// Versão B, "mesa de análise": o minimapa grande e o placar do instante em cima; embaixo, a linha do tempo como a
// régua de um editor de vídeo, com o gráfico em faixa fina, a faixa da partida (objetivos e lutas) e uma faixa por
// herói com os abates, mortes, buybacks, runas e compras. A agulha atravessa tudo.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/v2";
import type { TimelineData, TimelinePlayer } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { MetricTabs, PlayControls } from "./controls";
import { FightLane, Lane, ObjectiveLane, playerItems } from "./event-lane";
import { InstantBoard } from "./instant-board";
import { InstantFacts } from "./instant-facts";
import { InstantMinimap } from "./instant-minimap";
import { TimeAxis, TimeFrame } from "./time-frame";
import { TimelineChart } from "./timeline-chart";
import { useTimeline, type TimelineApi } from "./use-timeline";

const LABEL_WIDTH = 128;

function TrackLabel({ p, api }: { p: TimelinePlayer; api: TimelineApi }) {
  const order = api.selected.indexOf(p.index);
  return (
    <button
      type="button"
      aria-pressed={order !== -1}
      onClick={() => api.toggle(p.index)}
      className={cn("flex w-full min-w-0 items-center gap-1.5 rounded-sm pl-1 text-left hover:bg-bg-elevated/70", api.selected.length > 0 && order === -1 && "opacity-50")}
    >
      <span className="h-4 w-0.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} aria-hidden="true" />
      {p.heroIcon && <Image src={p.heroIcon} alt="" width={16} height={16} unoptimized className="size-4 shrink-0 rounded-sm" />}
      <span className={cn("truncate font-body text-[0.72rem]", order === 0 ? "text-gold-bright" : order === 1 ? "text-text-display" : "text-text-muted")}>{p.name}</span>
    </button>
  );
}

function Tracks({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const matchLabel = <span className="pl-1 font-display text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-text-faded">{t("trackMatch")}</span>;
  return (
    <>
      <div className="relative border-t border-border-subtle/60 pt-1">
        <div className="absolute left-0 top-1" style={{ width: LABEL_WIDTH - 8 }}>{matchLabel}</div>
        <ObjectiveLane data={data} api={api} />
        <FightLane data={data} api={api} className="mb-1" />
      </div>
      {data.players.map((p) => (
        <Lane
          key={p.index}
          api={api}
          items={playerItems(t, data, p.index)}
          rowHeight={20}
          maxRows={1}
          label={<TrackLabel p={p} api={api} />}
          className={cn("border-t border-border-subtle/40", p.index === 5 && "border-border-strong", api.selected.includes(p.index) && "bg-bg-elevated/45")}
        />
      ))}
    </>
  );
}

export function VariantB({ data }: { data: TimelineData }) {
  const t = useTranslations("linhaTempo");
  const api = useTimeline(data, "advantage");
  return (
    <div className="flex flex-col gap-3" onKeyDown={api.onKeyDown}>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] min-[1700px]:grid-cols-[minmax(0,27rem)_minmax(0,1fr)]">
        <Panel className="flex flex-col gap-1 p-2">
          <InstantMinimap data={data} t={api.t} selected={api.selected} />
          <InstantFacts data={data} t={api.t} className="px-1" />
        </Panel>
        <Panel className="p-2">
          <InstantBoard data={data} api={api} />
        </Panel>
      </div>
      <Panel className="flex flex-col gap-2 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <MetricTabs metrics={data.metrics} api={api} compact />
          <PlayControls api={api} />
        </div>
        <TimeFrame api={api} left={LABEL_WIDTH} right={10} label={t("sliderAria")} className="mt-6">
          <TimelineChart data={data} api={api} height={120} future="show" />
          <Tracks data={data} api={api} />
          <TimeAxis />
        </TimeFrame>
      </Panel>
    </div>
  );
}
