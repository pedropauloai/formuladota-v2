"use client";

// Peças do desenho do gráfico da linha do tempo: a grade, a área da vantagem do time, os pontos no instante, o
// ícone do herói na ponta de cada linha (a corrida) e as paradas no box marcadas nas linhas.

import { useId } from "react";
import type { DeathStop, TimelinePlayer } from "@/lib/dota/timeline/types";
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

/** Empurra para baixo o que encosta no de cima, sem sair da área do desenho. */
function spread(ys: number[], size: number, min: number, max: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const out = [...ys];
  let prev = -Infinity;
  for (const o of order) {
    const y = Math.max(o.y, prev + size, min);
    out[o.i] = y;
    prev = y;
  }
  const overflow = (prev ?? 0) - max;
  if (overflow > 0) for (const o of order) out[o.i] = Math.max(min, (out[o.i] ?? 0) - overflow);
  return out;
}

export interface Head {
  player: TimelinePlayer;
  x: number;
  y: number;
  /** Em foco ou comparação. */
  focus: boolean;
}

const HEAD_SIZE = 18;

/**
 * Quais pontas ganham o ícone: com herói em foco, só os em foco; sem foco, de cima para baixo, quem não encosta
 * num ícone já posto (no pelotão embolado ficam só os pontos, e os ícones aparecem conforme a corrida se espalha).
 */
function visibleHeads(heads: Head[]): Head[] {
  if (heads.some((h) => h.focus)) return heads.filter((h) => h.focus);
  const shown: Head[] = [];
  for (const h of [...heads].sort((a, b) => a.y - b.y)) {
    if (shown.every((s) => Math.abs(s.y - h.y) >= HEAD_SIZE + 1)) shown.push(h);
  }
  return shown;
}

/** Na corrida, o ícone do herói vai na ponta da linha dele, com um fio quando precisa afastar. */
export function HeroHeads({ heads, plot }: { heads: Head[]; plot: Plot }) {
  const shown = visibleHeads(heads);
  const ys = spread(shown.map((h) => h.y - HEAD_SIZE / 2), HEAD_SIZE + 1, plot.top, plot.bottom - HEAD_SIZE);
  return (
    <g>
      {shown.map((h, i) => {
        const y = ys[i] ?? h.y;
        return (
          <g key={h.player.index}>
            <line x1={h.x} y1={h.y} x2={h.x + 10} y2={y + HEAD_SIZE / 2} stroke={h.player.color} strokeWidth={1} />
            <rect x={h.x + 10} y={y} width={HEAD_SIZE} height={HEAD_SIZE} rx={2} fill={h.player.color} />
            {h.player.heroIcon && <image href={h.player.heroIcon} x={h.x + 11} y={y + 1} width={HEAD_SIZE - 2} height={HEAD_SIZE - 2} preserveAspectRatio="xMidYMid slice" />}
          </g>
        );
      })}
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
          <rect x={m.x - 4} y={m.y - 4} width={8} height={8} rx={1} className="fill-bg-deep" stroke={m.color} strokeWidth={2} />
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
