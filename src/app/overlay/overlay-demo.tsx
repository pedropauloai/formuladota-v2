"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type TouchEvent } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { Panel, plate } from "@/components/v2";
import { heroPortraitUrl } from "@/lib/dota/hero-assets";
import { cn } from "@/lib/utils";

const VIEWS = ["match", "objectives", "threats", "draft", "guides", "settings"] as const;
const DRAFT_MODES = ["allies", "enemies", "bans"] as const;
const HEROES = {
  axe: "Axe", puck: "Puck", lion: "Lion", jakiro: "Jakiro",
  lina: "Lina", tinker: "Tinker", rubick: "Rubick", juggernaut: "Juggernaut",
  earthshaker: "Earthshaker", ancient_apparition: "Ancient Apparition",
} as const;
type Hero = keyof typeof HEROES;
const DRAFT_HEROES = Object.keys(HEROES) as Hero[];
const INITIAL_DRAFT: Record<(typeof DRAFT_MODES)[number], Hero[]> = {
  allies: ["jakiro"], enemies: ["axe", "puck"], bans: ["lina"],
};
const THREATS = [
  { hero: "axe", skill: "Culling Blade", icon: "axe_culling_blade", seconds: 75 },
  { hero: "puck", skill: "Dream Coil", icon: "puck_dream_coil", seconds: 75 },
  { hero: "lion", skill: "Finger of Death", icon: "lion_finger_of_death", seconds: 100 },
] as const;
const INITIAL_TIME = 7 * 60 + 45;
const CAPTURES = {
  match: { src: "/overlay/dota-partida-06dez2026.webp", url: "https://steamcommunity.com/sharedfiles/filedetails/?id=3852101178" },
  draft: { src: "/overlay/dota-draft-06dez2026.webp", url: "https://steamcommunity.com/sharedfiles/filedetails/?id=3852123370" },
};

function time(seconds: number) {
  const safe = Math.max(0, seconds);
  return [Math.floor(safe / 60), safe % 60].map((part) => String(part).padStart(2, "0")).join(":");
}

function DemoLine({ children, value }: { children: ReactNode; value: string }) {
  return <div className="flex min-w-0 items-center justify-between gap-2 border-b border-border-subtle py-2 last:border-0"><span>{children}</span><strong className="shrink-0 font-display text-gold tabular-nums">{value}</strong></div>;
}

function HeroPortrait({ hero, className, decorative = false }: { hero: Hero; className?: string; decorative?: boolean }) {
  return <Image src={heroPortraitUrl(hero)} alt={decorative ? "" : HEROES[hero]} width={256} height={144}
    unoptimized draggable={false} className={cn("aspect-video w-12 shrink-0 rounded-sm object-cover", className)} />;
}

function SpellIcon({ icon }: { icon: string }) {
  return <Image src={`https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/abilities/${icon}.png`}
    alt="" width={24} height={24} unoptimized className="size-6 shrink-0 rounded-sm" />;
}

export function OverlayDemo({ copy }: { copy: Record<string, string> }) {
  const t = (key: string) => copy[key] ?? key;
  const [index, setIndex] = useState(0);
  const [clock, setClock] = useState(INITIAL_TIME);
  const [playing, setPlaying] = useState(false);
  const [timers, setTimers] = useState({ roshan: INITIAL_TIME + 92, tormentor: INITIAL_TIME + 438 });
  const [threats, setThreats] = useState<number[]>([INITIAL_TIME + 28, INITIAL_TIME + 12, 0]);
  const [draftMode, setDraftMode] = useState<(typeof DRAFT_MODES)[number]>("enemies");
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [role, setRole] = useState(2);
  const [scale, setScale] = useState(100);
  const [opacity, setOpacity] = useState(100);
  const [notes, setNotes] = useState(true);
  const [toast, setToast] = useState("");
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const view = VIEWS[index] ?? VIEWS[0];
  const capture = view === "draft" ? CAPTURES.draft : CAPTURES.match;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setClock((current) => current + 1), 1000);
    return () => window.clearInterval(timer);
  }, [playing]);

  function select(when: number, focus = false) {
    const next = (when + VIEWS.length) % VIEWS.length;
    setIndex(next);
    setToast("");
    if (focus) tabs.current[next]?.focus();
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: VIEWS.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next, true);
  }

  function stopSwipe(event: TouchEvent<HTMLElement>) {
    const origin = swipe.current;
    swipe.current = null;
    const touch = event.changedTouches.item(0);
    if (!origin || !touch) return;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.25) select(index + (dx < 0 ? 1 : -1));
  }

  function pick(hero: Hero) {
    setDraft((previous) => {
      const entry = previous[draftMode];
      // Um herói só pode ocupar uma lista por vez.
      if (!entry.includes(hero) && entry.length >= 5) return previous;
      const remove = (part: Hero[]) => part.filter((name) => name !== hero);
      return {
        ...Object.fromEntries(DRAFT_MODES.map((mode) => [mode, remove(previous[mode])])),
        [draftMode]: entry.includes(hero) ? remove(entry) : [...entry, hero],
      } as typeof previous;
    });
  }

  function reset() {
    setPlaying(false);
    setClock(INITIAL_TIME);
    setTimers({ roshan: INITIAL_TIME + 92, tormentor: INITIAL_TIME + 438 });
    setThreats([INITIAL_TIME + 28, INITIAL_TIME + 12, 0]);
    setDraft(INITIAL_DRAFT);
    setDraftMode("enemies");
    setRole(2);
    setScale(100);
    setOpacity(100);
    setNotes(true);
    select(0);
  }

  const quiet = plate({ kind: "ghost" });
  const tabPlate = plate({ kind: "tab" });
  const action = "min-h-9 min-w-0 max-w-full whitespace-normal px-3 py-1 text-center leading-tight";
  const roleButtons = (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("role")}>
      <span className="mr-1 text-xs text-text-muted">{t("role")}</span>
      {[1, 2, 3, 4, 5].map((position) => <button key={position} type="button" aria-pressed={role === position} onClick={() => setRole(position)} className={cn(tabPlate, "min-h-8 min-w-8 p-1")}>{position}</button>)}
    </div>
  );

  return (
    <Panel as="section" aria-label={t("title")} className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle p-2 sm:p-3">
        <button type="button" aria-label={t("previous")} onClick={() => select(index - 1)} className={cn(quiet, "size-9 p-1")}><ChevronLeft size={18} aria-hidden /></button>
        <div role="tablist" aria-label={t("title")} className="order-3 flex w-full min-w-0 flex-wrap gap-1.5 sm:order-none sm:w-auto sm:flex-1" onKeyDown={keyboard}>
          {VIEWS.map((name, i) => (
            <button key={name} id={"demo-tab-" + name} ref={(node) => { tabs.current[i] = node; }} type="button" role="tab" aria-selected={index === i} aria-controls="overlay-demo-stage" tabIndex={index === i ? 0 : -1} onClick={() => select(i)} className={cn(tabPlate, action)}>{t(name)}</button>
          ))}
        </div>
        <button type="button" aria-label={t("next")} onClick={() => select(index + 1)} className={cn(quiet, "size-9 p-1")}><ChevronRight size={18} aria-hidden /></button>
        <span className="ml-auto font-display text-xs tabular-nums text-text-muted" aria-hidden>{index + 1} / {VIEWS.length}</span>
      </div>

      <div id="overlay-demo-stage" role="tabpanel" aria-labelledby={"demo-tab-" + view}
        className="relative isolate flex min-h-110 touch-pan-y flex-col justify-between gap-8 bg-bg-deep p-3 md:min-h-122 md:p-5 lg:aspect-video"
        onTouchStart={(event) => {
          const touch = event.touches.item(0);
          swipe.current = !touch || (event.target as HTMLElement).closest("button,input,label,select") ? null : { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={stopSwipe}
        onTouchCancel={() => { swipe.current = null; }}>
        <Image src={capture.src} alt="" fill fetchPriority={view === "match" ? "high" : "auto"} loading="eager" sizes="(min-width: 2600px) 45vw, (min-width: 1200px) 1152px, 100vw" className="-z-20 object-cover object-center" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-bg-deep/90 via-bg-deep/15 to-bg-deep/50" />
        <div className="flex flex-wrap items-start justify-between gap-2">
          <span className={cn(plate({ kind: "tag", tone: "gold" }), "self-start")}>{t("simulated")}</span>
          <div className="flex items-center gap-2">
            <span className="border border-border-subtle bg-bg-deep/95 px-2 py-1 font-display text-lg tabular-nums text-gold">{time(clock)}</span>
            <button type="button" onClick={() => setPlaying(!playing)} aria-pressed={playing} className={cn(quiet, action)}>
              {playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />} {playing ? t("pause") : t("play")}
            </button>
          </div>
        </div>

        {view === "draft" && <div className="mx-auto grid w-full max-w-xl grid-cols-2 gap-2 rounded-md border border-border-subtle bg-bg-deep/95 p-2 sm:gap-4" data-draft-lineup>
          {(["allies", "enemies"] as const).map((side) => (
            <div key={side} className="min-w-0" role="group" aria-label={t(side)}>
              <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wide text-text-muted">{t(side)}</p>
              <div className={cn("grid grid-cols-5 gap-0.5 border-b-2 pb-0.5 sm:gap-1", side === "allies" ? "border-emerald-500" : "border-red-500")}>
                {Array.from({ length: 5 }, (_, slot) => {
                  const hero = draft[side][slot];
                  return hero ? <span key={slot} title={HEROES[hero]}><HeroPortrait hero={hero} className="w-full" /></span>
                    : <span key={slot} aria-hidden className="aspect-video rounded-sm bg-white/10" />;
                })}
              </div>
            </div>
          ))}
        </div>}

        <div className="flex min-w-0 flex-col items-end gap-2">
          <div className="w-full max-w-sm min-w-0" style={{ maxWidth: 360 * scale / 100, opacity: view === "settings" ? 1 : opacity / 100 }}>
            <Panel className="min-w-0 border-t-2 border-gold p-3 text-sm text-text-body sm:p-4">
              <h2 className="mb-1 font-display-condensed text-2xl leading-none uppercase text-text-display">{t(view)}</h2>
              {view === "match" && <>
                <HeroPortrait hero="ancient_apparition" className="mt-2 w-16" />
                <DemoLine value={time(INITIAL_TIME + 12 - clock)}><span className="flex items-center gap-2"><SpellIcon icon="ancient_apparition_ice_blast" />Ice Blast</span></DemoLine>
                <DemoLine value={t("ready")}><span className="flex items-center gap-2"><SpellIcon icon="ancient_apparition_cold_feet" />Cold Feet</span></DemoLine>
                <DemoLine value={time(8 * 60 - clock)}>{t("rune")}</DemoLine>
                {notes && <p className="mt-2 text-xs text-text-muted">{t("farm")}</p>}
              </>}
              {view === "objectives" && <>
                <DemoLine value={time(timers.roshan - clock)}>Roshan</DemoLine>
                <DemoLine value={time(timers.tormentor - clock)}>Tormentor</DemoLine>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button className={cn(quiet, action)} type="button" onClick={() => { setTimers({ ...timers, roshan: clock + 480 }); setToast(t("timerUpdated")); }}>{t("markRoshan")}</button>
                  <button className={cn(quiet, action)} type="button" onClick={() => { setTimers({ ...timers, tormentor: clock + 600 }); setToast(t("timerUpdated")); }}>{t("markTormentor")}</button>
                </div>
              </>}
              {view === "threats" && <>
                <p className="mb-2 text-xs text-text-muted">{t("threatHint")}</p>
                <div className="space-y-1.5">
                  {THREATS.map(({ hero, skill, icon, seconds }, i) => <button key={hero} type="button" aria-pressed={(threats[i] ?? 0) > clock} onClick={() => setThreats((old) => old.map((until, j) => j === i ? (until > clock ? 0 : clock + seconds) : until))} className={cn(quiet, action, "flex w-full justify-between")}>
                    <span className="flex min-w-0 items-center gap-2"><HeroPortrait hero={hero} /><SpellIcon icon={icon} /><span className="sr-only">{skill}</span></span><strong className="text-gold tabular-nums">{(threats[i] ?? 0) > clock ? time((threats[i] ?? 0) - clock) : t("ready")}</strong>
                  </button>)}
                </div>
              </>}
              {view === "draft" && <>
                <div className="my-2 flex flex-wrap gap-1.5" role="group" aria-label={t("draft")}>
                  {DRAFT_MODES.map((mode) => <button key={mode} type="button" aria-pressed={draftMode === mode} onClick={() => setDraftMode(mode)} className={cn(tabPlate, action)}>{t(mode)} · {draft[mode].length}</button>)}
                </div>
                <div className="mb-2 grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                  {DRAFT_HEROES.map((hero) => <button key={hero} type="button" aria-label={HEROES[hero]} title={HEROES[hero]}
                    disabled={!draft[draftMode].includes(hero) && draft[draftMode].length >= 5}
                    aria-pressed={draft[draftMode].includes(hero)} onClick={() => pick(hero)}
                    className="relative min-h-9 min-w-0 overflow-hidden rounded-sm border border-border-subtle bg-bg-deep hover:border-gold focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-40 aria-pressed:border-gold aria-pressed:ring-1 aria-pressed:ring-gold">
                    <HeroPortrait hero={hero} className="size-full" decorative />
                    {draft[draftMode].includes(hero) && <span aria-hidden className="absolute right-0 top-0 bg-gold px-1 text-[10px] font-bold leading-tight text-bg-deep">✓</span>}
                  </button>)}
                </div>
                <div className="flex items-center gap-2 text-xs text-text-muted">
                  <span>{t("suggestion")}</span><HeroPortrait hero={draft.enemies.includes("puck") ? "lion" : "earthshaker"} />
                </div>
              </>}
              {view === "guides" && <>
                <HeroPortrait hero="tinker" className="my-2 w-20" />{roleButtons}
                <p className="mt-2 text-sm">{role === 2 ? t("guideMid") : t("guideOther")}</p>
              </>}
              {view === "settings" && <div className="mt-2 grid gap-2">
                {([["scale", scale, setScale, 75, 125], ["opacity", opacity, setOpacity, 40, 100]] as const).map(([name, value, set, min, max]) =>
                  <label key={name} className="grid min-w-0 grid-cols-[5rem_minmax(0,1fr)_2.5rem] items-center gap-2">
                    <span>{t(name)}</span><input type="range" min={min} max={max} step={5} value={value} onChange={(e) => set(Number(e.target.value))} className="m-0 min-w-0 w-full accent-gold" /><span className="text-right tabular-nums">{value}%</span>
                  </label>)}
                <label className="flex items-center gap-2"><input type="checkbox" checked={notes} onChange={(event) => setNotes(event.target.checked)} className="accent-gold" />{t("notes")}</label>
                <button type="button" onClick={reset} className={cn(quiet, action, "justify-self-start")}><RotateCcw size={14} aria-hidden /> {t("reset")}</button>
              </div>}
            </Panel>
          </div>
          {toast && <p role="status" className="max-w-full bg-bg-deep/95 px-2 py-1 text-xs text-gold">{toast}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border-subtle px-3 py-2 text-xs leading-relaxed text-text-muted">
        <p>{t("caption")}</p>
        <a href={capture.url} target="_blank" rel="noreferrer" className="text-gold underline underline-offset-2">{t("captureSource")}</a>
      </div>
    </Panel>
  );
}
