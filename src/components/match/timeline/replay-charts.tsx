"use client";

// As subpáginas que vêm da reprodução do STRATZ. Nível: um degrau por herói, com um ponto em cada subida (o segundo
// exato do STRATZ). Chance de vitória: a dos Iluminados minuto a minuto, num eixo só de 100% a 100% passando por
// 50% no meio (acima, a cor dos Iluminados; abaixo, a dos Temidos). A conta da chance é a do STRATZ.

import { useTranslations } from "next-intl";
import type { MetricId, TimelineData } from "@/lib/dota/timeline/types";
import { chanceAt, levelOf, levelUps } from "@/lib/dota/timeline/with-replay";
import { seriesPath, type TimeScale } from "./chart-math";
import { Grid, SignedArea, type Plot } from "./chart-parts";
import { useFrame } from "./time-frame";
import type { TimelineApi } from "./use-timeline";

const MAX_LEVEL = 30;

/** As subpáginas desenhadas aqui. */
export function isReplayMetric(metric: MetricId): metric is "level" | "chance" {
  return metric === "level" || metric === "chance";
}

interface ChartProps {
  data: TimelineData;
  api: TimelineApi;
  height: number;
}

function plotOf(scale: TimeScale, lo: number, hi: number, height: number): Plot {
  const top = 8;
  const bottom = height - 4;
  return { scale, top, bottom, lo, hi, y: (v) => bottom - ((v - lo) / (hi - lo || 1)) * (bottom - top) };
}

/** O degrau do nível do 0:00 até o segundo `until`. */
function levelPath(ups: readonly number[], plot: Plot, until: number): string {
  const { scale, y } = plot;
  let level = 1;
  let d = `M${scale.xOf(0).toFixed(1)},${y(1).toFixed(1)}`;
  for (const t of ups) {
    if (t > until) break;
    level += 1;
    d += `H${scale.xOf(t).toFixed(1)}V${y(level).toFixed(1)}`;
  }
  return `${d}H${scale.xOf(Math.min(until, scale.end)).toFixed(1)}`;
}

function LevelLine({ data, api, plot, player }: { data: TimelineData; api: TimelineApi; plot: Plot; player: number }) {
  const ups = levelUps(data, player);
  const focus = api.selected.includes(player);
  const dim = api.selected.length > 0 && !focus;
  const color = data.players[player]?.color;
  const width = focus ? 2.75 : 2;
  return (
    <g opacity={dim ? 0.16 : 1}>
      <g fill="none" stroke={color} strokeLinejoin="round">
        <path d={levelPath(ups, plot, Infinity)} strokeWidth={width} strokeOpacity={0.22} />
        <path d={levelPath(ups, plot, api.t)} strokeWidth={width} />
      </g>
      {ups.map((u, k) =>
        u <= api.t ? <circle key={`${u}-${k}`} cx={plot.scale.xOf(u)} cy={plot.y(k + 2)} r={focus ? 3 : 2.25} fill={color} /> : null,
      )}
    </g>
  );
}

function LevelChart({ data, api, height }: ChartProps) {
  const t = useTranslations("linhaTempo");
  // Do nível 1 ao 30: o eixo marca 10, 20 e 30.
  const plot = plotOf(useFrame(), 1, MAX_LEVEL, height);
  const order = data.players.map((p) => p.index).sort((a, b) => Number(api.selected.includes(a)) - Number(api.selected.includes(b)));
  const x = plot.scale.xOf(api.t);
  return (
    <svg width={plot.scale.width} height={height} role="img" aria-label={t("chartAria", { metric: t("metric.level") })} className="block overflow-visible">
      <Grid plot={plot} format={String} />
      {order.map((i) => <LevelLine key={i} data={data} api={api} plot={plot} player={i} />)}
      {order.map((i) => {
        if (api.selected.length > 0 && !api.selected.includes(i)) return null;
        return <circle key={`c${i}`} cx={x} cy={plot.y(levelOf(data, i, api.t) ?? 1)} r={4} fill={data.players[i]?.color} className="stroke-bg-base" strokeWidth={2} />;
      })}
    </svg>
  );
}

function ChanceChart({ data, api, height }: ChartProps) {
  const t = useTranslations("linhaTempo");
  const plot = plotOf(useFrame(), -50, 50, height);
  const values = (data.replay?.winRates ?? []).map((r) => (r - 0.5) * 100);
  const x = plot.scale.xOf(api.t);
  const now = chanceAt(data, api.t);
  return (
    <svg width={plot.scale.width} height={height} role="img" aria-label={t("chartAria", { metric: t("metric.chance") })} className="block overflow-visible">
      <Grid plot={plot} format={(v) => `${Math.round(50 + Math.abs(v))}%`} />
      <SignedArea plot={plot} values={values} labels={{ radiant: t("radiant"), dire: t("dire") }} />
      <path d={seriesPath(values, plot.scale, plot.y)} fill="none" strokeWidth={2} strokeLinejoin="round" className="stroke-text-display" />
      <rect x={x} y={plot.top} width={Math.max(0, plot.scale.width - plot.scale.right - x)} height={plot.bottom - plot.top} className="fill-bg-base" fillOpacity={0.6} />
      {now !== null && <circle cx={x} cy={plot.y((now - 0.5) * 100)} r={4} className="fill-text-display stroke-bg-base" strokeWidth={2} />}
    </svg>
  );
}

/** O gráfico da subpágina Nível ou Chance de vitória. */
export function ReplayChart({ data, api, height }: ChartProps) {
  return api.metric === "chance" ? <ChanceChart data={data} api={api} height={height} /> : <LevelChart data={data} api={api} height={height} />;
}
