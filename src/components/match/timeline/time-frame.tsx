"use client";

// A moldura do tempo: mede a largura uma vez e dá a mesma escala (segundo → pixel) ao gráfico e às faixas de
// eventos embaixo dele, para tudo se alinhar. Passar o mouse mostra o instante; clicar ou arrastar fixa. A agulha
// do tempo atravessa a moldura inteira.

import { createContext, useContext, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { clock } from "@/lib/dota/timeline/instant";
import { tenMinuteMarks, timeScale, type TimeScale } from "./chart-math";
import type { TimelineApi } from "./use-timeline";

const FrameContext = createContext<TimeScale | null>(null);

export function useFrame(): TimeScale {
  const scale = useContext(FrameContext);
  if (!scale) throw new Error("useFrame fora de uma TimeFrame");
  return scale;
}

function useWidth(ref: React.RefObject<HTMLDivElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry?.contentRect.width ?? 0)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

interface TimeFrameProps {
  api: TimelineApi;
  /** Espaço à esquerda (rótulos do eixo e das faixas) e à direita do desenho. */
  left: number;
  right: number;
  label: string;
  hideSlider?: boolean;
  className?: string;
  children: ReactNode;
}

export function TimeFrame({ api, left, right, label, hideSlider = false, className, children }: TimeFrameProps) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useWidth(ref);
  const scale = useMemo(() => timeScale(width, api.start, api.end, left, right), [width, api.start, api.end, left, right]);
  const dragging = useRef(false);
  const tAt = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    // Na tela de 1440 de altura a página tem zoom: o mouse vem em pixel da tela e o desenho mede em pixel da página.
    return scale.tOf((e.clientX - rect.left) * (width / (rect.width || 1)));
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button, a")) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    api.pin(tAt(e));
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => (dragging.current ? api.pin(tAt(e)) : api.preview(tAt(e)));
  const onUp = () => {
    dragging.current = false;
  };
  return (
    <div
      ref={ref}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerLeave={() => !dragging.current && api.preview(null)}
      className={cn("relative cursor-crosshair touch-none select-none", className)}
    >
      {!hideSlider && <input
        type="range"
        min={api.start}
        max={api.end}
        step={10}
        value={Math.round(api.pinned)}
        onChange={(e) => api.pin(Number(e.target.value))}
        aria-label={label}
        aria-valuetext={clock(api.pinned)}
        className="sr-only"
      />}
      {width > 0 && <FrameContext.Provider value={scale}>{children}</FrameContext.Provider>}
      {width > 0 && <TenMinuteLines scale={scale} />}
      {width > 0 && api.ghost !== null && <GhostLine x={scale.xOf(api.ghost)} label={clock(api.ghost)} />}
      {width > 0 && <Playhead x={scale.xOf(api.t)} label={clock(api.t)} pinned={!api.hovering} />}
    </div>
  );
}

/** Com o instante travado pelo clique: onde o mouse está, sem mexer no mapa nem no cartão. Clicar ali leva o tempo. */
function GhostLine({ x, label }: { x: number; label: string }) {
  return (
    <div aria-hidden="true" data-linha-fantasma className="pointer-events-none absolute inset-y-0 z-[var(--z-elevated)]" style={{ left: x }}>
      <div className="absolute inset-y-0 w-0 -translate-x-1/2 border-l border-dashed border-text-display/55" />
      <span className="absolute -top-0.5 -translate-x-1/2 -translate-y-full rounded-sm bg-bg-deep/80 px-1.5 py-0.5 font-display-condensed text-sm leading-none tabular-nums text-text-muted">
        {label}
      </span>
    </div>
  );
}

function Playhead({ x, label, pinned }: { x: number; label: string; pinned: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-[var(--z-elevated)]" style={{ left: x }}>
      <div className={cn("absolute inset-y-0 w-px -translate-x-1/2", pinned ? "bg-gold-bright" : "bg-text-display/70")} />
      <span className="absolute -top-0.5 -translate-x-1/2 -translate-y-full rounded-sm bg-bg-deep/90 px-1.5 py-0.5 font-display-condensed text-sm leading-none tabular-nums text-gold-bright ring-1 ring-gold-muted/50">
        {label}
      </span>
    </div>
  );
}

/** A linha tracejada de cada 10 minutos, atravessando o gráfico e as faixas, para achar o minuto de olho. */
function TenMinuteLines({ scale }: { scale: TimeScale }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {tenMinuteMarks(scale.end).map((t) => (
        <span key={t} data-marca-10min={t / 60} className="absolute inset-y-0 w-0 border-l border-dashed border-text-faded/45" style={{ left: scale.xOf(t) }} />
      ))}
    </div>
  );
}

/** Os minutos embaixo do gráfico, de 10 em 10, na escala da moldura: clicar num deles pausa exatamente ali.
 *  Com pré-jogo, o começo (-1:30) entra no eixo, para a contagem regressiva até o 0:00 ficar visível. */
export function TimeAxis({ api }: { api: TimelineApi }) {
  const scale = useFrame();
  const ticks = scale.start < 0 ? [scale.start, 0, ...tenMinuteMarks(scale.end)] : [0, ...tenMinuteMarks(scale.end)];
  return (
    <div aria-hidden="true" className="relative h-6 font-display text-[0.78rem] font-semibold tabular-nums text-text-muted">
      {ticks.map((t) => (
        <button
          key={t}
          type="button"
          tabIndex={-1}
          onClick={() => api.pin(t)}
          className="absolute top-1 -translate-x-1/2 rounded-sm px-1 transition-colors hover:bg-bg-elevated hover:text-gold-bright"
          style={{ left: scale.xOf(t) }}
        >
          {clock(t)}
        </button>
      ))}
    </div>
  );
}
