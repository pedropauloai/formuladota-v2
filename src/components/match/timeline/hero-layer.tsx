"use client";

// Os 10 heróis no minimapa no segundo do cursor (a posição do STRATZ): o rostinho recortado num círculo na cor do time,
// como no D2Edge; morto, some até renascer. Com herói em foco, os
// escolhidos ficam acesos e com o rastro dos últimos segundos, e os outros apagam.

import { useId } from "react";
import { TRAIL_SECONDS, heroAt, trailOf, type TrailPoint } from "@/lib/dota/timeline/positions";
import type { MapPoint, Team, TimelineData } from "@/lib/dota/timeline/types";

type At = (p: MapPoint) => { x: number; y: number };

function Trail({ heroId, points, color, at }: { heroId: number; points: TrailPoint[]; color: string | undefined; at: At }) {
  return (
    <g data-rastro={heroId} stroke={color} strokeLinecap="round">
      {points.slice(1).map((p, i) => {
        const a = at(points[i] ?? p);
        const b = at(p);
        return <line key={p.age} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeOpacity={0.3 + 0.65 * (1 - p.age / TRAIL_SECONDS)} strokeWidth={3} vectorEffect="non-scaling-stroke" />;
      })}
    </g>
  );
}

interface IconProps {
  heroId: number;
  x: number;
  y: number;
  size: number;
  icon: string | null;
  dim: boolean;
  label: string;
}

function HeroIcon({ heroId, x, y, size, icon, dim, label, team }: IconProps & { team: Team }) {
  const half = size / 2;
  const clipId = useId();
  const color = team === "radiant" ? "#3ec46d" : "#e0503c";
  return (
    <g data-heroi={heroId} opacity={dim ? 0.42 : 1}>
      <title>{label}</title>
      <clipPath id={clipId}>
        <circle cx={x} cy={y} r={half} />
      </clipPath>
      <circle cx={x} cy={y} r={half} fill={color} />
      {icon && (
        <g clipPath={`url(#${clipId})`}>
          <image href={icon} x={x - half} y={y - half} width={size} height={size} preserveAspectRatio="xMidYMid meet" />
        </g>
      )}
      <circle cx={x} cy={y} r={half} fill="none" stroke={color} strokeWidth={1} vectorEffect="non-scaling-stroke" />
    </g>
  );
}

/** O tamanho do ícone em % do lado do mapa: uns 21 px no mapa da aba e proporcional em tela cheia. */
export function HeroLayer({ data, t, selected, at, size = 4.6 }: { data: TimelineData; t: number; selected: number[]; at: At; size?: number }) {
  const replay = data.replay;
  if (!replay?.positions) return null;
  // Os escolhidos por cima dos outros.
  const order = data.players.map((p) => p.index).sort((a, b) => Number(selected.includes(a)) - Number(selected.includes(b)));
  return (
    <g>
      {selected.map((i) => {
        const track = replay.players[i];
        return track ? <Trail key={`rastro-${i}`} heroId={track.heroId} points={trailOf(track, t)} color={data.players[i]?.color} at={at} /> : null;
      })}
      {order.map((i) => {
        const p = data.players[i];
        const track = replay.players[i];
        const pos = track ? heroAt(track, t) : null;
        if (!p || !pos) return null;
        const { x, y } = at(pos);
        const dim = selected.length > 0 && !selected.includes(i);
        return <HeroIcon key={i} heroId={p.heroId} x={x} y={y} size={size} icon={p.heroIcon} dim={dim} label={`${p.heroName}, ${p.name}`} team={p.team} />;
      })}
    </g>
  );
}
