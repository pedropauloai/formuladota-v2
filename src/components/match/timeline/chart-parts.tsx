"use client";

// Peças do desenho do gráfico da linha do tempo: a grade, a área da vantagem do time e as paradas no box marcadas
// nas linhas.

import { useId } from "react";
import type { DeathStop } from "@/lib/dota/timeline/types";
import { valueTicks, minuteTicks, type TimeScale } from "./chart-math";

export interface Plot {
  scale: TimeScale;
  top: number;
  bottom: number;
  lo: number;
  hi: number;
  y: (v: number) => number;
}

export function Grid({ plot, format }: { plot: Plot; format: (n: number) => string }) {
  const { scale } = plot;
  return (
    <g aria-hidden="true">
      {minuteTicks(scale).map((t) => (
        <line key={`m${t}`} x1={scale.xOf(t)} x2={scale.xOf(t)} y1={plot.top} y2={plot.bottom} className="stroke-border-strong" strokeOpacity={0.55} />
      ))}
      {valueTicks(plot.lo, plot.hi).map((v) => (
        <g key={`v${v}`}>
          <line x1={scale.left} x2={scale.width - scale.right} y1={plot.y(v)} y2={plot.y(v)} className={v === 0 ? "stroke-text-faded" : "stroke-border-strong"} strokeOpacity={v === 0 ? 0.6 : 0.45} />
          <text x={scale.left - 6} y={plot.y(v)} dy="0.32em" textAnchor="end" className="fill-text-faded font-body text-[0.68rem] tabular-nums">
            {format(v)}
          </text>
        </g>
      ))}
    </g>
  );
}

/** A vantagem do time: acima do zero na cor dos Iluminados, abaixo na dos Temidos. */
export function SignedArea({ plot, values, labels }: { plot: Plot; values: readonly number[]; labels: { radiant: string; dire: string } }) {
  const id = `tl${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { scale } = plot;
  const zero = plot.y(0);
  const pts = values.map((v, i) => `${scale.xOf(i * 60).toFixed(1)},${plot.y(v).toFixed(1)}`);
  const area = `M${scale.xOf(0)},${zero} L${pts.join(" L")} L${scale.xOf((values.length - 1) * 60)},${zero} Z`;
  return (
    <g>
      <defs>
        <clipPath id={`${id}-acima`}><rect x={0} y={0} width={scale.width} height={zero} /></clipPath>
        <clipPath id={`${id}-abaixo`}><rect x={0} y={zero} width={scale.width} height={Math.max(0, plot.bottom - zero)} /></clipPath>
      </defs>
      <path d={area} clipPath={`url(#${id}-acima)`} className="fill-play-primary" fillOpacity={0.2} />
      <path d={area} clipPath={`url(#${id}-abaixo)`} className="fill-brand-primary" fillOpacity={0.24} />
      <polyline points={pts.join(" ")} fill="none" className="stroke-text-display" strokeWidth={2} strokeLinejoin="round" />
      <text x={scale.left + 8} y={plot.top + 12} className="fill-play-primary font-display text-[0.68rem] font-semibold uppercase tracking-[0.12em]">{labels.radiant}</text>
      <text x={scale.left + 8} y={plot.bottom - 6} className="fill-brand-text font-display text-[0.68rem] font-semibold uppercase tracking-[0.12em]">{labels.dire}</text>
    </g>
  );
}

export interface StopMark {
  stop: DeathStop;
  x: number;
  y: number;
  color: string;
  dim: boolean;
  label: string | null;
}

/** A parada no box: um quadradinho na linha de quem morreu; no foco, com o preço em cima. */
export function StopMarks({ marks }: { marks: StopMark[] }) {
  return (
    <g>
      {marks.map((m) => (
        <g key={`${m.stop.victim}-${m.stop.t}`} opacity={m.dim ? 0.2 : 1}>
          <rect x={m.x - 3.5} y={m.y - 3.5} width={7} height={7} rx={1} className="fill-bg-deep" stroke={m.color} strokeWidth={1.75} />
          {m.label && (
            <text x={m.x} y={m.y - 9} textAnchor="middle" className="fill-text-body font-body text-[0.66rem] font-semibold tabular-nums">
              {m.label}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}
