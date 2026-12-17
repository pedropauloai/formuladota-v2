"use client";

// O minimapa no instante do cursor: prédios de pé (os que caíram ficam só no contorno), wards vivas com o dono,
// o Roshan na toca (no patch medido), a luta que está acontecendo, as mortes dos últimos 30 segundos com o herói e,
// com a reprodução do STRATZ, os 10 heróis andando. Com heróis em foco, as wards e os heróis dos outros apagam.
// Cada imagem do mapa tem o seu enquadramento (o do patch). O mouse em cima de prédio, sentinela, Roshan, luta ou
// morte abre a dica com o acontecimento inteiro (event-tip.ts); a área de toque é um pouco maior que o desenho, que é pequeno.

import { useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Circle, LocateFixed, Minus, Plus, RotateCcw } from "lucide-react";
import { dicaEvento } from "@/lib/dota/dicas/alvo";
import { gameCoordToPct } from "@/lib/dota/match-vision";
import { cellToOldgrowthPct } from "@/lib/dota/timeline/backdrop-2d";
import { RoshanMark as RoshanMarkSvg } from "./map-marks";
import { buildingsAt, clock, fightAt, recentDeaths, roshanAt, wardsAt } from "@/lib/dota/timeline/instant";
import type { BuildingLife, MapPoint, TimelineData, WardLife } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { HeroLayer } from "./hero-layer";
import { cameraTransform, constrainCamera, DEFAULT_MINIMAP_CAMERA, heroCameraPosition, MINIMAP_MAX_ZOOM, panCamera, zoomCamera, type CameraPoint, type MinimapCamera } from "./minimap-camera";
import { useEventTips } from "./use-event-tips";

const RECENT = 30;
const SEM_FOCO = { focavel: false } as const;

type At = (p: MapPoint) => { x: number; y: number };

function atFor(minimap: TimelineData["minimap"]): At {
  // Com a arte Oldgrowth (7.42), os marcadores usam a conta do mundo; sem
  // ela, o enquadramento em células de sempre.
  if (minimap.world) return (p) => cellToOldgrowthPct(p);
  return (p) => {
    const { leftPct, topPct } = gameCoordToPct(p.x, p.y, minimap);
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
  return <RoshanMarkSvg x={x} y={y} state={r.state} t={t} />;
}

interface MinimapProps {
  data: TimelineData;
  t: number;
  selected: number[];
  /** O lado do ícone do herói em % do mapa. */
  heroSize?: number;
  className?: string;
  /** O Replay habilita os controles sem mudar o layout original dos outros mapas. */
  interactive?: boolean;
  /** No painel do relatório, enquadra o herói quando chegam as posições reais. */
  followOnOpen?: boolean;
  teamRingsOnOpen?: boolean;
  /** Os botões da barra abaixo do mapa (tela cheia, 3D): o mapa fica limpo, sem nada por cima dele. */
  children?: ReactNode;
}

type MinimapPointer = CameraPoint & { startX: number; startY: number };

function midpoint(a: CameraPoint, b: CameraPoint): CameraPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function inStage(p: CameraPoint, rect: DOMRect): CameraPoint {
  return { x: (p.x - rect.left) / rect.width * 100, y: (p.y - rect.top) / rect.height * 100 };
}

const CONTROL = "flex size-9 items-center justify-center rounded-md text-text-display hover:bg-white/10 disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-gold-bright";

export function InstantMinimap({ data, t, selected, heroSize, className, interactive = false, followOnOpen = false, teamRingsOnOpen = followOnOpen, children }: MinimapProps) {
  const tr = useTranslations("linhaTempo");
  useEventTips(data);
  const at = atFor(data.minimap);
  const { standing, fallen } = buildingsAt(data, t);
  const [camera, setCamera] = useState<MinimapCamera>(DEFAULT_MINIMAP_CAMERA);
  const [following, setFollowing] = useState(followOnOpen);
  // No painel guiado, distingue os adversários no recorte. No replay comum começa desligado.
  const [showTeamRing, setShowTeamRing] = useState(teamRingsOnOpen);
  const studio = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, MinimapPointer>());
  const dragged = useRef(false);
  const helpId = useId();
  const selectedHero = selected.length === 1 ? selected[0] : undefined;
  const track = interactive && selectedHero !== undefined && data.replay?.positions ? data.replay.players[selectedHero] : undefined;
  const canFollow = !!track?.t.length;
  const isFollowing = following && canFollow;
  const target = isFollowing && track ? heroCameraPosition(track, t) : null;
  const view = target ? constrainCamera({ ...at(target), zoom: followOnOpen && camera === DEFAULT_MINIMAP_CAMERA ? 2.5 : camera.zoom }) : camera;
  const transform = interactive ? cameraTransform(view) : undefined;

  function applyManual(next: MinimapCamera) {
    setFollowing(false);
    setCamera(next);
  }

  function stepZoom(factor: number) {
    setCamera(zoomCamera(view, view.zoom * factor));
  }

  function reset() {
    applyManual(DEFAULT_MINIMAP_CAMERA);
  }

  const wheelZoom = useEffectEvent((event: WheelEvent) => {
    const el = studio.current;
    if (!el || document.activeElement !== el || event.ctrlKey || event.metaKey) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1);
    if (!delta) return;
    // Não capture a rolagem da página quando o zoom já chegou ao limite.
    if ((view.zoom <= 1 && delta > 0) || (view.zoom >= MINIMAP_MAX_ZOOM && delta < 0)) return;
    event.preventDefault();
    applyManual(zoomCamera(view, view.zoom * Math.exp(-Math.max(-340, Math.min(340, delta)) / 410), inStage({ x: event.clientX, y: event.clientY }, rect)));
  });

  useEffect(() => {
    const el = studio.current;
    if (!interactive || !el) return;
    const handle = (event: WheelEvent) => wheelZoom(event);
    el.addEventListener("wheel", handle, { passive: false });
    return () => el.removeEventListener("wheel", handle);
  }, [interactive]);

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch" && event.button !== 0) return;
    event.currentTarget.focus({ preventScroll: true });
    if (view.zoom <= 1 && event.pointerType !== "touch") return;
    if (pointers.current.size >= 2) return;
    if (!pointers.current.size) dragged.current = false;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
    // Depois de reconhecer o gesto capturamos o ponteiro. Um toque em um marcador continua disponível para o tooltip.
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const point = { ...before, x: event.clientX, y: event.clientY };
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointers.current.set(event.pointerId, point);
    const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const priorDistance = Math.hypot(before.x - other.x, before.y - other.y);
      const distance = Math.hypot(point.x - other.x, point.y - other.y);
      if (priorDistance < 5 || distance < 5) return;
      dragged.current = true;
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
      applyManual(zoomCamera(view, view.zoom * distance / priorDistance, inStage(midpoint(before, other), rect), inStage(midpoint(point, other), rect)));
    } else if (view.zoom > 1 && (dragged.current || Math.hypot(point.x - point.startX, point.y - point.startY) >= 5)) {
      dragged.current = true;
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
      applyManual(panCamera(view, { x: (point.x - before.x) * 100 / rect.width, y: (point.y - before.y) * 100 / rect.height }));
    }
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
  }

  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "+" || event.key === "=") stepZoom(1.4);
    else if (event.key === "-" || event.key === "−") stepZoom(1 / 1.4);
    else if (event.key === "0" || event.key === "Home") reset();
    else if (view.zoom > 1 && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      applyManual(panCamera(view, {
        x: event.key === "ArrowLeft" ? 11 : event.key === "ArrowRight" ? -11 : 0,
        y: event.key === "ArrowUp" ? 11 : event.key === "ArrowDown" ? -11 : 0,
      }));
    } else return;
    event.preventDefault();
    // As teclas da câmera não devem também alterar o segundo do replay.
    event.stopPropagation();
  }

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="relative aspect-square w-full overflow-hidden rounded-sm bg-bg-deep">
        <div
          ref={studio}
          className={cn("absolute inset-0 overflow-hidden", interactive && "focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-bright", interactive && view.zoom > 1 && "cursor-grab active:cursor-grabbing")}
          style={interactive ? { touchAction: view.zoom > 1 ? "none" : "pan-y" } : undefined}
          role={interactive ? "group" : undefined}
          aria-label={interactive ? tr("mapCameraLabel") : undefined}
          aria-describedby={interactive ? helpId : undefined}
          tabIndex={interactive ? 0 : undefined}
          data-minimap-viewport={interactive ? "" : undefined}
          data-minimap-zoom={interactive ? view.zoom.toFixed(2) : undefined}
          data-minimap-center={interactive ? `${view.x.toFixed(2)},${view.y.toFixed(2)}` : undefined}
          onPointerDown={interactive ? down : undefined}
          onPointerMove={interactive ? move : undefined}
          onPointerUp={interactive ? end : undefined}
          onPointerCancel={interactive ? end : undefined}
          onPointerLeave={interactive ? (event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) end(event); } : undefined}
          onDoubleClick={interactive ? reset : undefined}
          onKeyDown={interactive ? key : undefined}
        >
          <div className="absolute inset-0 origin-center" style={transform ? { transform } : undefined}>
            <Image src={data.minimap.src} alt="" fill unoptimized className="object-cover" />
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" role="img" aria-label={tr("minimapAria", { time: clock(t) })}>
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
              <HeroLayer data={data} t={t} selected={selected} at={at} size={heroSize} showTeamRing={showTeamRing} />
            </svg>
          </div>
        </div>
      </div>
      {interactive && (
        <>
          <p id={helpId} className="sr-only">{tr("mapCameraHelp")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <div className="flex gap-0.5 rounded-md border border-white/15 bg-bg-deep/90 p-0.5" role="group" aria-label={tr("mapCameraLabel")}>
              <button className={CONTROL} type="button" aria-label={tr("mapZoomOut")} title={tr("mapZoomOut")} disabled={view.zoom <= 1} onClick={() => stepZoom(1 / 1.4)}><Minus size={16} aria-hidden="true" /></button>
              <button className={CONTROL} type="button" aria-label={tr("mapZoomIn")} title={tr("mapZoomIn")} disabled={view.zoom >= MINIMAP_MAX_ZOOM} onClick={() => stepZoom(1.4)}><Plus size={16} aria-hidden="true" /></button>
              <button className={CONTROL} type="button" aria-label={tr("mapReset")} title={tr("mapReset")} disabled={view.zoom <= 1 && !isFollowing} onClick={reset}><RotateCcw size={15} aria-hidden="true" /></button>
              <button className={cn(CONTROL, isFollowing && "bg-gold-bright/20 text-gold-bright")} type="button" aria-label={tr("mapFollow")} title={tr("mapFollow")} aria-pressed={isFollowing} disabled={!canFollow} onClick={() => {
                if (isFollowing) applyManual(view);
                else { setCamera({ ...view, zoom: Math.max(2, view.zoom) }); setFollowing(true); }
              }}><LocateFixed size={16} aria-hidden="true" /></button>
              <button className={cn(CONTROL, showTeamRing && "bg-gold-bright/20 text-gold-bright")} type="button" aria-label={tr("mapTeamRing")} title={tr("mapTeamRing")} aria-pressed={showTeamRing} onClick={() => setShowTeamRing(!showTeamRing)}><Circle size={16} aria-hidden="true" /></button>
            </div>
            {children}
          </div>
        </>
      )}
    </div>
  );
}
