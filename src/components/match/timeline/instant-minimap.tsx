"use client";

// O minimapa no instante do cursor: prédios de pé (os que caíram ficam só no contorno), wards vivas com o dono,
// o Roshan na toca (no patch medido), a luta que está acontecendo, as mortes dos últimos 30 segundos com o herói e,
// com a reprodução do STRATZ, os 10 heróis andando. Com heróis em foco, as wards e os heróis dos outros apagam.
// Cada imagem do mapa tem o seu enquadramento (o do patch), e os portais ganham um ícone porque a espiral da arte
// some no tamanho da aba. O mouse em cima de prédio, sentinela, Roshan, portal, luta ou morte abre a dica com o
// acontecimento inteiro (event-tip.ts); a área de toque é um pouco maior que o desenho, que é pequeno.

import type { ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Orbit, Shield } from "lucide-react";
import { dicaEvento } from "@/lib/dota/dicas/alvo";
import { gameCoordToPct, type MinimapFrame } from "@/lib/dota/match-vision";
import { buildingsAt, clock, fightAt, recentDeaths, roshanAt, wardsAt } from "@/lib/dota/timeline/instant";
import type { BuildingLife, MapPoint, TimelineData, WardLife } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { HeroLayer } from "./hero-layer";
import { useEventTips } from "./use-event-tips";

const RECENT = 30;
const SEM_FOCO = { focavel: false } as const;

type At = (p: MapPoint) => { x: number; y: number };

function atFor(frame: MinimapFrame): At {
  return (p) => {
    const { leftPct, topPct } = gameCoordToPct(p.x, p.y, frame);
    return { x: leftPct, y: topPct };
  };
}

const TEAM_FILL = { radiant: "fill-play-primary", dire: "fill-brand-primary" } as const;
const TEAM_STROKE = { radiant: "stroke-play-primary", dire: "stroke-brand-text" } as const;

function BuildingMark({ b, fallen, at }: { b: BuildingLife; fallen: boolean; at: At }) {
  const { x, y } = at(b.pos);
  const size = b.kind === "fort" ? 3.6 : b.kind === "tower" ? 2.4 : 1.7;
  const toque = size + 1.6;
  return (
    <g {...dicaEvento({ tipo: "predio", id: b.id }, SEM_FOCO)}>
      <rect x={x - toque / 2} y={y - toque / 2} width={toque} height={toque} fill="transparent" />
      <rect
        x={x - size / 2}
        y={y - size / 2}
        width={size}
        height={size}
        rx={0.3}
        className={fallen ? "fill-none stroke-text-faded" : cn(TEAM_FILL[b.team], "stroke-bg-deep")}
        strokeWidth={1}
        strokeOpacity={fallen ? 0.55 : 1}
        vectorEffect="non-scaling-stroke"
      />
    </g>
  );
}

function WardMark({ w, indice, dim, at }: { w: WardLife; indice: number; dim: boolean; at: At }) {
  const { x, y } = at(w.pos);
  return (
    <g opacity={dim ? 0.3 : 1} {...dicaEvento({ tipo: "sentinela", indice }, SEM_FOCO)}>
      <circle cx={x} cy={y} r={2.4} fill="transparent" />
      {w.isObs ? (
        <circle cx={x} cy={y} r={1.25} className={cn(TEAM_FILL[w.team], "stroke-bg-deep")} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      ) : (
        <rect x={x - 1} y={y - 1} width={2} height={2} transform={`rotate(45 ${x} ${y})`} className={cn("fill-bg-deep/40", TEAM_STROKE[w.team])} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      )}
    </g>
  );
}

function FightRing({ data, t, at }: { data: TimelineData; t: number; at: At }) {
  const fight = fightAt(data, t);
  if (!fight?.center) return null;
  const c = at(fight.center);
  const r = Math.max(4, ...fight.deaths.map((d) => Math.hypot(at(d.pos).x - c.x, at(d.pos).y - c.y) + 2.5));
  return (
    <circle
      cx={c.x}
      cy={c.y}
      r={r}
      className="fill-gold/10 stroke-gold-bright"
      strokeWidth={1.5}
      vectorEffect="non-scaling-stroke"
      {...dicaEvento({ tipo: "batalha", indice: data.fights.indexOf(fight) }, SEM_FOCO)}
    />
  );
}

function DeathMarks({ data, t, at }: { data: TimelineData; t: number; at: At }) {
  return (
    <>
      {recentDeaths(data, t, RECENT).map((d) => {
        const { x, y } = at(d.pos);
        const icon = data.players[d.victim]?.heroIcon;
        const indice = data.deaths.findIndex((m) => m.victim === d.victim && m.t === d.t);
        const dica = indice === -1 ? {} : dicaEvento({ tipo: "morte", indice }, SEM_FOCO);
        return (
          <g key={`${d.victim}-${d.t}`} opacity={1 - ((t - d.t) / RECENT) * 0.55} {...dica}>
            {icon && <image href={icon} x={x - 2.4} y={y - 2.4} width={4.8} height={4.8} />}
            <path d={`M${x - 2.6},${y - 2.6} L${x + 2.6},${y + 2.6} M${x + 2.6},${y - 2.6} L${x - 2.6},${y + 2.6}`} className="stroke-brand-text" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </g>
        );
      })}
    </>
  );
}

function RoshanMark({ data, t, at }: { data: TimelineData; t: number; at: At }) {
  const r = roshanAt(data, t);
  if (!r.pos) return null;
  const { x, y } = at(r.pos);
  return (
    <g opacity={r.state === "alive" ? 1 : r.state === "maybe" ? 0.6 : 0.35} {...dicaEvento({ tipo: "roshan", t }, SEM_FOCO)}>
      <circle cx={x} cy={y} r={2.6} className="fill-bg-deep/80 stroke-gold-bright" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      <Shield x={x - 1.6} y={y - 1.6} width={3.2} height={3.2} className="text-gold-bright" strokeWidth={2.5} aria-hidden="true" />
    </g>
  );
}

/** Os portais, como o minimapa do jogo mostra: um disco escuro com o ícone, nos pontos medidos nos saltos das partidas. */
function PortalMarks({ data, at }: { data: TimelineData; at: At }) {
  return (
    <>
      {data.minimap.portals.map((p) => {
        const { x, y } = at(p);
        return (
          <g key={`${p.x}-${p.y}`} {...dicaEvento({ tipo: "portal" }, SEM_FOCO)}>
            <circle cx={x} cy={y} r={2.7} className="fill-bg-deep/75 stroke-text-display/80" strokeWidth={1.25} vectorEffect="non-scaling-stroke" />
            <Orbit x={x - 1.9} y={y - 1.9} width={3.8} height={3.8} className="text-text-display" strokeWidth={2.25} aria-hidden="true" />
          </g>
        );
      })}
    </>
  );
}

interface MinimapProps {
  data: TimelineData;
  t: number;
  selected: number[];
  /** O lado do ícone do herói em % do mapa. */
  heroSize?: number;
  className?: string;
  /** O que fica por cima do mapa, nas bordas escuras (o botão da tela cheia e o crédito). */
  children?: ReactNode;
}

export function InstantMinimap({ data, t, selected, heroSize, className, children }: MinimapProps) {
  const tr = useTranslations("linhaTempo");
  useEventTips(data);
  const at = atFor(data.minimap);
  const { standing, fallen } = buildingsAt(data, t);
  return (
    <div className={cn("relative aspect-square w-full overflow-hidden rounded-sm bg-bg-deep", className)}>
      <Image src={data.minimap.src} alt="" fill unoptimized className="object-cover" />
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" role="img" aria-label={tr("minimapAria", { time: clock(t) })}>
        <PortalMarks data={data} at={at} />
        {fallen.map((b) => <BuildingMark key={b.id} b={b} fallen at={at} />)}
        {standing.map((b) => <BuildingMark key={b.id} b={b} fallen={false} at={at} />)}
        <RoshanMark data={data} t={t} at={at} />
        {wardsAt(data, t).map((w) => (
          <WardMark
            key={`${w.owner}-${w.placed}-${w.pos.x}-${w.isObs}`}
            w={w}
            indice={data.wards.indexOf(w)}
            dim={selected.length > 0 && !selected.includes(w.owner)}
            at={at}
          />
        ))}
        <FightRing data={data} t={t} at={at} />
        <DeathMarks data={data} t={t} at={at} />
        <HeroLayer data={data} t={t} selected={selected} at={at} size={heroSize} />
      </svg>
      {children}
    </div>
  );
}
