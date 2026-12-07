"use client";

import { useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import { getImageProps } from "next/image";
import { ChevronLeft, ChevronRight, Maximize, Minimize } from "lucide-react";
import { Panel, plate } from "@/components/v2";
import { cn } from "@/lib/utils";
import styles from "./overlay.module.css";

export type OverlayScene = { id: string; label: string; description: string; source: string; credit: string; detail?: string };

export function OverlayDemo({ scenes, copy }: {
  scenes: OverlayScene[];
  copy: { title: string; caption: string; previous: string; next: string; detail: string; back: string; openGuide: string; closeGuide: string };
}) {
  const [index, setIndex] = useState(0);
  const [frame, setFrame] = useState<"auto" | "full" | "detail">("auto");
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const scene = scenes[index];
  if (!scene) return null;
  const image = getImageProps({
    src: frame === "detail" && scene.detail ? scene.detail : scene.source,
    alt: scene.description,
    fill: true,
    className: "object-contain",
    loading: "eager",
    fetchPriority: index === 0 ? "high" : "auto",
  }).props;

  function select(when: number, focus = false) {
    const next = (when + scenes.length) % scenes.length;
    setIndex(next);
    setFrame("auto");
    if (focus) tabs.current[next]?.focus();
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: scenes.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next, true);
  }

  function endSwipe(event: TouchEvent<HTMLDivElement>) {
    const origin = swipe.current;
    swipe.current = null;
    const touch = event.changedTouches.item(0);
    if (!origin || !touch) return;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.3) select(index + (dx < 0 ? 1 : -1));
  }
  const nav = cn(plate({ kind: "ghost" }), "size-9 shrink-0 p-1");

  return (
    <Panel as="section" aria-label={copy.title} className="overflow-hidden">
      <div id="overlay-demo-stage" role="tabpanel" aria-labelledby={"demo-tab-" + scene.id}
        className={cn(styles.capture, "relative mx-auto aspect-video touch-pan-y overflow-hidden bg-bg-deep",
          frame === "auto" && scene.detail && "max-sm:aspect-[4/3]",
          frame === "detail" && "max-sm:aspect-[4/3]")}
        onTouchStart={(event) => {
          const touch = event.touches.item(0);
          swipe.current = touch && !(event.target as HTMLElement).closest("button") ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={endSwipe} onTouchCancel={() => { swipe.current = null; }}>
        <picture>
          {frame === "auto" && scene.detail && <source media="(max-width: 639px)" srcSet={scene.detail} />}
          {/* A imagem vem de getImageProps: picture carrega só um recorte, sem duplicar o arquivo. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...image} />
        </picture>
        {/* Navegação em cima dos botões que existem na interface capturada, sem simular dados do jogo. */}
        {scene.id === "threats" && scenes.some((entry) => entry.id === "guides") && frame !== "detail" && (
          <button type="button" aria-label={copy.openGuide}
            onClick={() => select(scenes.findIndex((entry) => entry.id === "guides"), true)}
            className={cn(styles.guideHotspot, frame === "full" && styles.guideHotspotFull)}
          />
        )}
        {scene.id === "guides" && scenes.some((entry) => entry.id === "threats") && frame !== "detail" && (
          <button type="button" aria-label={copy.closeGuide}
            onClick={() => select(scenes.findIndex((entry) => entry.id === "threats"), true)}
            className={cn(styles.guideCloseHotspot, frame === "auto" && "hidden sm:block")}
          />
        )}
        {scene.detail && (
          <button type="button" onClick={() => {
            const showingDetail = frame === "detail" ||
              (frame === "auto" && window.matchMedia("(max-width: 639px)").matches);
            setFrame(showingDetail ? "full" : "detail");
          }} className={cn(nav, "absolute bottom-2 right-2 border border-white/20 bg-bg-deep/95")}>
            <span className={cn(frame === "full" && "hidden", frame === "auto" && "sm:hidden")}>
              <Minimize size={17} aria-hidden /><span className="sr-only">{copy.back}</span>
            </span>
            <span className={cn(frame === "detail" && "hidden", frame === "auto" && "hidden sm:inline")}>
              <Maximize size={17} aria-hidden /><span className="sr-only">{copy.detail}</span>
            </span>
          </button>
        )}
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 border-t border-border-subtle p-1.5 sm:gap-2 sm:px-3">
        <button type="button" aria-label={copy.previous} className={nav} onClick={() => select(index - 1)}><ChevronLeft size={18} aria-hidden /></button>
        <div role="tablist" aria-label={copy.title} onKeyDown={keyboard} className="flex min-w-0 flex-wrap items-center justify-center gap-1 sm:gap-2">
          {scenes.map(({ id, label }, i) => (
            <button key={id} id={"demo-tab-" + id} ref={(node) => { tabs.current[i] = node; }}
              type="button" role="tab" aria-selected={index === i} aria-controls="overlay-demo-stage"
              tabIndex={index === i ? 0 : -1} onClick={() => select(i)}
              className={cn(plate({ kind: "tab" }), "min-h-9 px-2 py-1 text-center leading-tight")}>{label}</button>
          ))}
        </div>
        <button type="button" aria-label={copy.next} className={nav} onClick={() => select(index + 1)}><ChevronRight size={18} aria-hidden /></button>
      </div>
      <p className="border-t border-border-subtle px-3 py-1.5 text-center text-xs leading-snug text-text-muted">
        {copy.caption} <a href={scene.credit} target="_blank" rel="noreferrer" className="whitespace-nowrap text-gold underline underline-offset-2">Dota 2 · Steam</a>
      </p>
    </Panel>
  );
}
