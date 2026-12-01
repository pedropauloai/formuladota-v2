"use client";

// O estado da linha do tempo: o segundo fixado (clique, arraste, teclado, tocar) e o de passagem (o mouse em cima
// do gráfico mostra o instante sem fixar), a subpágina, os heróis em foco (até dois: o segundo é a comparação) e o
// tocar, que anda 1 minuto de jogo por segundo.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { endOf } from "@/lib/dota/timeline/instant";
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
  end: number;
  playing: boolean;
  metric: MetricId;
  /** Os heróis em foco: o primeiro é o foco, o segundo a comparação. */
  selected: number[];
  setMetric: (metric: MetricId) => void;
  pin: (t: number) => void;
  preview: (t: number | null) => void;
  togglePlay: () => void;
  step: (delta: number) => void;
  toggle: (player: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

function usePlayback(playing: boolean, end: number, pinnedRef: { current: number }, setPinned: (t: number) => void, stop: () => void) {
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const next = pinnedRef.current + ((now - last) / 1000) * GAME_SECONDS_PER_SECOND;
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
  }, [playing, end, pinnedRef, setPinned, stop]);
}

/** As setas do teclado andam no tempo em qualquer lugar da página (fora de campo de texto). */
function useArrowKeys(step: (delta: number) => void) {
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable='true']") || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      step((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? BIG_STEP : STEP));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);
}

/** Foco e comparação: clicar liga e desliga; o terceiro herói troca a comparação e o foco fica. */
function useSelection() {
  const play = useSound();
  const [selected, setSelected] = useState<number[]>([]);
  const toggle = useCallback((player: number) => {
    play("click");
    setSelected((cur) => {
      if (cur.includes(player)) return cur.filter((p) => p !== player);
      return cur.length === 0 ? [player] : [cur[0] ?? player, player];
    });
  }, [play]);
  return { selected, toggle };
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

function useClock(end: number) {
  const play = useSound();
  const [pinned, setPinnedState] = useState(end);
  const [hover, setHover] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const pinnedRef = useRef(end);
  const setPinned = useCallback((t: number) => {
    pinnedRef.current = t;
    setPinnedState(t);
  }, []);
  const stop = useCallback(() => setPlaying(false), []);
  usePlayback(playing, end, pinnedRef, setPinned, stop);
  // Fixar apaga o instante de passagem: arrastando ou no teclado, o que aparece é o fixado.
  const pin = useCallback((t: number) => {
    setPlaying(false);
    setHover(null);
    setPinned(Math.max(0, Math.min(end, t)));
  }, [end, setPinned]);
  const step = useCallback((delta: number) => pin(Math.round(pinnedRef.current) + delta), [pin]);
  const togglePlay = useCallback(() => {
    play("click");
    setHover(null);
    if (!playing && pinnedRef.current >= end) setPinned(0);
    setPlaying((p) => !p);
  }, [play, playing, end, setPinned]);
  const preview = useCallback((t: number | null) => setHover(playing ? null : t), [playing]);
  return { pinned, hover, playing, pin, step, togglePlay, preview };
}

export function useTimeline(data: TimelineData, initialMetric: MetricId): TimelineApi {
  const end = endOf(data);
  const clock = useClock(end);
  const { selected, toggle } = useSelection();
  const { metric, setMetric } = useMetric(data, initialMetric);
  useArrowKeys(clock.step);
  const { togglePlay, pin } = clock;
  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>) => {
    const el = event.target as HTMLElement;
    if (event.key === " " && !el.closest("button, a, input")) {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      pin(event.key === "Home" ? 0 : end);
    }
  }, [togglePlay, pin, end]);
  return {
    t: clock.hover ?? clock.pinned, pinned: clock.pinned, hovering: clock.hover !== null, end, playing: clock.playing,
    metric, selected, setMetric, pin, preview: clock.preview, togglePlay, step: clock.step, toggle, onKeyDown,
  };
}
