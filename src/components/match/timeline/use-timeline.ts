"use client";

// O estado da linha do tempo: o segundo fixado (clique, arraste, teclado, tocar) e o de passagem (o mouse em cima
// do gráfico mostra o instante sem fixar), a subpágina, os heróis em foco e o tocar, que anda 1 minuto de jogo por
// segundo. Clicar trava o instante: o mouse passa a mostrar só a linha-fantasma, até soltar (Esc ou o "Pausado").

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { hoverMode } from "@/lib/dota/timeline/clock-mode";
import { endOf, startOf } from "@/lib/dota/timeline/instant";
import { nextSelection } from "@/lib/dota/timeline/selection";
import type { MetricId, TimelineData } from "@/lib/dota/timeline/types";
import { useSound } from "@/lib/sound/hooks";

const GAME_SECONDS_PER_SECOND = 60;
const STEP = 10;
const BIG_STEP = 60;

export interface TimelineApi {
  /** O instante mostrado: o de passagem, ou o fixado. */
  t: number;
  pinned: number;
  hovering: boolean;
  /** Com o instante travado: onde o mouse está, para a linha-fantasma (não muda o mapa nem o cartão). */
  ghost: number | null;
  /** O clique travou o instante: o mouse não mexe mais no mapa e no cartão. */
  locked: boolean;
  release: () => void;
  /** O primeiro segundo: o começo do pré-jogo quando a reprodução o cobre, senão 0. */
  start: number;
  end: number;
  playing: boolean;
  speed: number;
  setSpeed: (speed: number) => void;
  metric: MetricId;
  /** Os heróis em foco: o primeiro é o foco, o segundo a comparação. */
  selected: number[];
  setMetric: (metric: MetricId) => void;
  pin: (t: number) => void;
  preview: (t: number | null) => void;
  togglePlay: () => void;
  step: (delta: number) => void;
  toggle: (player: number) => void;
  focus: (player: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

function usePlayback(playing: boolean, end: number, speed: number, pinnedRef: { current: number }, setPinned: (t: number) => void, stop: () => void) {
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const next = pinnedRef.current + ((now - last) / 1000) * speed;
      last = now;
      if (next >= end) {
        setPinned(end);
        stop();
        return;
      }
      setPinned(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, end, speed, pinnedRef, setPinned, stop]);
}

/** As setas do teclado andam no tempo em qualquer lugar da página (fora de campo de texto). */
function useArrowKeys(step: (delta: number) => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable='true']") || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      step((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? BIG_STEP : STEP));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, active]);
}

/** Os heróis escolhidos nas fotos: clicar liga e desliga, sem limite (nextSelection). */
function useSelection(initialSelected: number[] = []) {
  const play = useSound();
  const [selected, setSelected] = useState<number[]>(initialSelected);
  const toggle = useCallback((player: number) => {
    play("click");
    setSelected((cur) => nextSelection(cur, player));
  }, [play]);
  const focus = useCallback((player: number) => setSelected((cur) => cur[0] === player ? cur.slice(1) : [player, ...cur.filter((p) => p !== player)]), []);
  return { selected, toggle, focus };
}

function useMetric(data: TimelineData, initial: MetricId) {
  const play = useSound();
  const [metric, setState] = useState<MetricId>(data.metrics.includes(initial) ? initial : data.metrics[0] ?? "gold");
  const setMetric = useCallback((m: MetricId) => {
    play("tab");
    setState(m);
  }, [play]);
  return { metric, setMetric };
}

function useClock(start: number, end: number, replayMode: boolean, active: boolean, initialT?: number) {
  const play = useSound();
  const initialTime = initialT !== undefined ? Math.max(start, Math.min(end, initialT)) : replayMode ? start : end;
  const [pinned, setPinnedState] = useState(initialTime);
  const [hover, setHover] = useState<number | null>(null);
  const [ghost, setGhost] = useState<number | null>(null);
  const [locked, setLocked] = useState(initialT !== undefined);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(replayMode ? 1 : GAME_SECONDS_PER_SECOND);
  const pinnedRef = useRef(initialTime);
  const setPinned = useCallback((t: number) => {
    pinnedRef.current = t;
    setPinnedState(t);
  }, []);
  const stop = useCallback(() => setPlaying(false), []);
  // Leaving both timeline tabs freezes the cursor and drops transient hover.
  if (!active && playing) setPlaying(false);
  if (!active && hover !== null) setHover(null);
  if (!active && ghost !== null) setGhost(null);
  usePlayback(active && playing, end, speed, pinnedRef, setPinned, stop);
  // Fixar (clique, arraste, teclado) pausa e trava o instante: o mouse depois só mostra a linha-fantasma.
  const pin = useCallback((t: number) => {
    setPlaying(false);
    setHover(null);
    setLocked(true);
    setPinned(Math.max(start, Math.min(end, t)));
  }, [start, end, setPinned]);
  const step = useCallback((delta: number) => pin(Math.round(pinnedRef.current) + delta), [pin]);
  const release = useCallback(() => {
    setLocked(false);
    setGhost(null);
  }, []);
  const togglePlay = useCallback(() => {
    play("click");
    setHover(null);
    setGhost(null);
    if (!playing && pinnedRef.current >= end) setPinned(start);
    // Pausar pelo botão também trava: o tempo fica onde parou, e o play continua dali.
    if (playing) setLocked(true);
    setPlaying((p) => !p);
  }, [play, playing, end, start, setPinned]);
  const preview = useCallback((t: number | null) => {
    const mode = hoverMode(playing, locked);
    setHover(mode === "previa" ? t : null);
    setGhost(mode === "fantasma" ? t : null);
  }, [playing, locked]);
  return { pinned, hover, ghost, locked, playing, speed, setSpeed, pin, step, togglePlay, preview, release };
}

export function useTimeline(data: TimelineData, initialMetric: MetricId, replayMode = false, active = true, opts?: { initialT?: number; initialSelected?: number[] }): TimelineApi {
  const start = startOf(data);
  const end = endOf(data);
  const clock = useClock(start, end, replayMode, active, opts?.initialT);
  const { selected, toggle, focus } = useSelection(opts?.initialSelected);
  const { metric, setMetric } = useMetric(data, initialMetric);
  useArrowKeys(clock.step, active);
  const { togglePlay, pin, release, locked } = clock;
  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
    const el = event.target as HTMLElement;
    if (event.key === " " && !el.closest("button, a, input")) {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      pin(event.key === "Home" ? start : end);
    } else if (event.key === "Escape" && locked) {
      event.preventDefault();
      release();
    }
  }, [togglePlay, pin, start, end, locked, release]);
  return {
    t: clock.hover ?? clock.pinned, pinned: clock.pinned, hovering: clock.hover !== null, ghost: clock.ghost, locked, release,
    start, end, playing: clock.playing, speed: clock.speed, setSpeed: clock.setSpeed, metric, selected, setMetric, pin, preview: clock.preview, togglePlay, step: clock.step, toggle, focus, onKeyDown,
  };
}
