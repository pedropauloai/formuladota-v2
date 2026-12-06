"use client";

// Os 10 heróis no minimapa no segundo do cursor (a posição do STRATZ): o rostinho recortado num círculo, como no
// D2Edge; morto, some até renascer. Cada herói tem o rastro dos últimos segundos na cor dele; com herói em foco,
// os escolhidos ficam acesos e os outros apagam (rastro e ícone). O círculo na cor do time é opcional
// (showTeamRing, desligado por padrão).

import { useId } from "react";
import { TRAIL_SECONDS, heroAt, trailOf, type TrailPoint } from "@/lib/dota/timeline/positions";
import type { MapPoint, Team, TimelineData } from "@/lib/dota/timeline/types";

type At = (p: MapPoint) => { x: number; y: number };

function Trail({ heroId, points, color, at, dim }: { heroId: number; points: TrailPoint[]; color: string | undefined; at: At; dim: boolean }) {
  return (
    <g data-rastro={heroId} stroke={color} strokeLinecap="round" opacity={dim ? 0.42 : 1}>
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

function HeroIcon({ heroId, x, y, size, icon, dim, label, team, showTeamRing }: IconProps & { team: Team; showTeamRing: boolean }) {
  const half = size / 2;
  const clipId = useId();
  const color = team === "radiant" ? "#3ec46d" : "#e0503c";
  return (
    <g data-heroi={heroId} opacity={dim ? 0.42 : 1}>
      <title>{label}</title>
      <clipPath id={clipId}>
        <circle cx={x} cy={y} r={half} />
      </clipPath>
      {showTeamRing && <circle cx={x} cy={y} r={half} fill={color} />}
      {icon && (
        <g clipPath={`url(#${clipId})`}>
          <image href={icon} x={x - half} y={y - half} width={size} height={size} preserveAspectRatio="xMidYMid meet" />
        </g>
      )}
      {showTeamRing && <circle cx={x} cy={y} r={half} fill="none" stroke={color} strokeWidth={1} vectorEffect="non-scaling-stroke" />}
    </g>
  );
}

/** O tamanho do ícone em % do lado do mapa: uns 21 px no mapa da aba e proporcional em tela cheia. */
export function HeroLayer({ data, t, selected, at, size = 4.6, showTeamRing = false }: { data: TimelineData; t: number; selected: number[]; at: At; size?: number; showTeamRing?: boolean }) {
  const replay = data.replay;
  if (!replay?.positions) return null;
  // Os escolhidos por cima dos outros.
  const order = data.players.map((p) => p.index).sort((a, b) => Number(selected.includes(a)) - Number(selected.includes(b)));
  return (
    <g>
      {data.players.map((p, i) => {
        const track = replay.players[i];
        if (!track) return null;
        const dim = selected.length > 0 && !selected.includes(i);
        return <Trail key={`rastro-${i}`} heroId={track.heroId} points={trailOf(track, t)} color={p.color} at={at} dim={dim} />;
      })}
      {order.map((i) => {
        const p = data.players[i];
        const track = replay.players[i];
        const pos = track ? heroAt(track, t) : null;
        if (!p || !pos) return null;
        const { x, y } = at(pos);
        const dim = selected.length > 0 && !selected.includes(i);
        return <HeroIcon key={i} heroId={p.heroId} x={x} y={y} size={size} icon={p.heroIcon} dim={dim} label={`${p.heroName}, ${p.name}`} team={p.team} showTeamRing={showTeamRing} />;
      })}
    </g>
  );
}
