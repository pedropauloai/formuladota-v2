"use client";

// O gráfico único da linha do tempo: uma linha por jogador (ou a vantagem do time), a grade, os pontos no
// instante e, quando a versão pede, o ícone do herói na ponta da linha e as paradas no box. O que ainda não
// aconteceu pode ficar apagado (fade), sumir (hide, a corrida) ou aparecer inteiro (show).

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { isTeamMetric } from "@/lib/dota/timeline/instant";
import { valueAt } from "@/lib/dota/timeline/series";
import type { MetricId, SeriesKey, TimelineData } from "@/lib/dota/timeline/types";
import { seriesPath, valueDomain } from "./chart-math";
import { Grid, HeroHeads, SignedArea, StopMarks, type Head, type Plot, type StopMark } from "./chart-parts";
import { useNumberFormats, type NumberFormats } from "./format";
import { useFrame } from "./time-frame";
import type { TimelineApi } from "./use-timeline";

export type FutureMode = "fade" | "hide" | "show";

interface ChartProps {
  data: TimelineData;
  api: TimelineApi;
  height: number;
  future: FutureMode;
  heads?: boolean;
  stops?: boolean;
}

/** As linhas do gráfico na subpágina: a de cada jogador, ou só a da vantagem dos Iluminados. */
export function chartRows(data: TimelineData, metric: MetricId): number[][] {
  if (metric === "xpAdvantage") return [data.advantage.xp];
  if (metric === "advantage") return [data.advantage.networth ?? data.advantage.gold];
  return data.series[metric as SeriesKey] ?? [];
}

function usePlot(rows: number[][], signed: boolean, height: number): Plot {
  const scale = useFrame();
  const [lo, hi] = useMemo(() => valueDomain(rows, signed), [rows, signed]);
  const top = 8;
  const bottom = height - 4;
  return { scale, top, bottom, lo, hi, y: (v) => bottom - ((v - lo) / (hi - lo || 1)) * (bottom - top) };
}

function PlayerLines({ data, rows, plot, api, future }: { data: TimelineData; rows: number[][]; plot: Plot; api: TimelineApi; future: FutureMode }) {
  const order = rows.map((_, i) => i).sort((a, b) => Number(api.selected.includes(a)) - Number(api.selected.includes(b)));
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      {order.map((i) => {
        const player = data.players[i];
        const row = rows[i] ?? [];
        const focus = api.selected.includes(i);
        const dim = api.selected.length > 0 && !focus;
        const width = focus ? 2.75 : 2;
        return (
          <g key={i} opacity={dim ? 0.16 : 1} stroke={player?.color}>
            {future === "fade" && <path d={seriesPath(row, plot.scale, plot.y)} strokeWidth={width} strokeOpacity={0.22} />}
            <path d={seriesPath(row, plot.scale, plot.y, future === "show" ? Infinity : api.t)} strokeWidth={width} />
          </g>
        );
      })}
    </g>
  );
}

function CursorDots({ data, rows, plot, api, team }: { data: TimelineData; rows: number[][]; plot: Plot; api: TimelineApi; team: boolean }) {
  const x = plot.scale.xOf(api.t);
  return (
    <g>
      {rows.map((row, i) => {
        const dim = !team && api.selected.length > 0 && !api.selected.includes(i);
        if (dim) return null;
        const color = team ? undefined : data.players[i]?.color;
        return <circle key={i} cx={x} cy={plot.y(valueAt(row, api.t))} r={4} fill={color} className={team ? "fill-text-display stroke-bg-base" : "stroke-bg-base"} strokeWidth={2} />;
      })}
    </g>
  );
}

function headsOf(data: TimelineData, rows: number[][], plot: Plot, api: TimelineApi): Head[] {
  const x = plot.scale.xOf(api.t);
  return data.players.map((player, i) => ({ player, x, y: plot.y(valueAt(rows[i] ?? [], api.t)), focus: api.selected.includes(i) }));
}

// Preço escrito só nas paradas mais caras de quem está em foco: número em toda parada vira ruído (a lista embaixo
// tem todas).
const PRICE_LABELS = 3;

function stopMarks(data: TimelineData, rows: number[][], plot: Plot, api: TimelineApi, fmt: NumberFormats, future: FutureMode): StopMark[] {
  const visible = data.deaths.filter((d) => future !== "hide" || d.t <= api.t);
  const focus = api.selected[0];
  const cursor = plot.scale.xOf(api.t);
  const labeled = new Set(
    visible
      // Colado no cursor fica o ícone do herói: o preço ali encostaria nele.
      .filter((d) => d.victim === focus && d.price !== null && cursor - plot.scale.xOf(d.t) > 40)
      .sort((a, b) => (b.price ?? 0) - (a.price ?? 0))
      .slice(0, PRICE_LABELS),
  );
  return visible.map((stop) => ({
    stop,
    x: plot.scale.xOf(stop.t),
    y: plot.y(valueAt(rows[stop.victim] ?? [], stop.t)),
    color: data.players[stop.victim]?.color ?? "currentColor",
    dim: api.selected.length > 0 && !api.selected.includes(stop.victim),
    label: labeled.has(stop) && stop.price !== null ? fmt.signedCompact(-stop.price) : null,
  }));
}

export function TimelineChart({ data, api, height, future, heads = false, stops = false }: ChartProps) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const team = isTeamMetric(api.metric);
  const rows = useMemo(() => chartRows(data, api.metric), [data, api.metric]);
  const plot = usePlot(rows, team, height);
  return (
    <svg width={plot.scale.width} height={height} role="img" aria-label={t("chartAria", { metric: t(`metric.${api.metric}`) })} className="block overflow-visible">
      <Grid plot={plot} format={fmt.compact} />
      {team ? (
        <SignedArea plot={plot} values={rows[0] ?? []} labels={{ radiant: t("radiant"), dire: t("dire") }} />
      ) : (
        <PlayerLines data={data} rows={rows} plot={plot} api={api} future={future} />
      )}
      {team && future !== "show" && (
        <rect x={plot.scale.xOf(api.t)} y={plot.top} width={Math.max(0, plot.scale.width - plot.scale.right - plot.scale.xOf(api.t))} height={plot.bottom - plot.top} className="fill-bg-base" fillOpacity={future === "hide" ? 1 : 0.6} />
      )}
      {stops && !team && <StopMarks marks={stopMarks(data, rows, plot, api, fmt, future)} />}
      <CursorDots data={data} rows={rows} plot={plot} api={api} team={team} />
      {heads && !team && <HeroHeads heads={headsOf(data, rows, plot, api)} plot={plot} />}
    </svg>
  );
}
