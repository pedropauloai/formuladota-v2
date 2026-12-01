"use client";

// Gráfico de várias linhas em SVG puro: uma linha por jogador, cada uma na cor dele (verdes e azuis nos
// Iluminados, vermelhos e laranjas nos Temidos). A legenda liga e desliga cada linha. Ouro, XP e last hits no tempo.

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import { useSound } from "@/lib/sound/hooks";
import { MinuteAxis } from "./minute-axis";

export interface ChartLine {
  name: string;
  color: string;
  heroIcon: string | null;
  values: number[];
}

const W = 800;

function fmtAxis(n: number): string {
  if (Math.abs(n) >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}

function Plot({ lines, hidden, height }: { lines: ChartLine[]; hidden: Set<number>; height: number }) {
  const visible = lines.filter((_, i) => !hidden.has(i));
  const n = Math.max(0, ...lines.map((l) => l.values.length));
  const maxY = Math.max(1, ...visible.flatMap((l) => l.values));
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * W : 0);
  const y = (v: number) => height - 6 - (v / maxY) * (height - 12);
  const yTicks = [0.25, 0.5, 0.75, 1].map((f) => Math.round(maxY * f));
  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true" className="block">
          {Array.from({ length: Math.ceil(n / 5) }, (_, k) => (
            <line key={`x${k}`} x1={x(k * 5)} y1={0} x2={x(k * 5)} y2={height} stroke="var(--color-border-strong)" strokeOpacity="0.5" vectorEffect="non-scaling-stroke" />
          ))}
          {yTicks.map((v) => (
            <line key={`y${v}`} x1={0} y1={y(v)} x2={W} y2={y(v)} stroke="var(--color-border-strong)" strokeOpacity="0.4" vectorEffect="non-scaling-stroke" />
          ))}
          {lines.map((l, i) =>
            hidden.has(i) || l.values.length < 2 ? null : (
              <polyline key={i} points={l.values.map((v, j) => `${x(j).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} fill="none" stroke={l.color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            )
          )}
        </svg>
        <YLabels ticks={yTicks.map((v) => ({ v, top: (y(v) / height) * 100 }))} />
      </div>
      <MinuteAxis minutes={n} />
    </div>
  );
}

/** Cada valor logo abaixo da linha de grade dele, em HTML para não esticar com o desenho. */
function YLabels({ ticks }: { ticks: { v: number; top: number }[] }) {
  return (
    <>
      {ticks.map(({ v, top }) => (
        <span key={v} aria-hidden="true" className="pointer-events-none absolute left-1 font-body text-[0.7rem] tabular-nums text-text-faded" style={{ top: `${top}%` }}>
          {fmtAxis(v)}
        </span>
      ))}
    </>
  );
}

export function MultiLineChart({ lines, label, height = 220 }: { lines: ChartLine[]; label: string; height?: number }) {
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const play = useSound();

  const toggle = (i: number) => {
    play("click");
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  return (
    <figure role="group" aria-label={label}>
      <Plot lines={lines} hidden={hidden} height={height} />
      <figcaption className="mt-3 flex flex-wrap gap-1">
        {lines.map((l, i) => (
          <button key={i} type="button" aria-pressed={!hidden.has(i)} onClick={() => toggle(i)} className={cn(plate({ kind: "ghost", small: true }), "min-h-7 gap-1.5 px-2 tracking-[0.08em]", hidden.has(i) && "opacity-45")}>
            <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: l.color }} />
            {l.heroIcon && <Image src={l.heroIcon} alt="" width={16} height={16} unoptimized className="size-4 rounded-sm object-cover" />}
            {l.name}
          </button>
        ))}
      </figcaption>
    </figure>
  );
}
