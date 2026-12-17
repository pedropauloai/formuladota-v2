"use client";

import Image from "next/image";
import { Coins, Play, Skull } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { plate } from "@/components/v2";
import { lerLance } from "@/lib/analise/relatorio/painel-replay";
import { exemploDoReplay } from "@/lib/analise/relatorio/exemplo-publico";
import type { MomentoDoRelatorio } from "@/lib/analise/relatorio/replay";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { levelOf } from "@/lib/dota/timeline/with-replay";
import { clock, countUntil } from "@/lib/dota/timeline/instant";
import type { TimelineData, TimelinePlayer } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";

type Leitura = NonNullable<ReturnType<typeof lerLance>>;
type Info = { data: TimelineData; focus: number; sample?: boolean };
const label = "font-display text-xs font-bold uppercase tracking-[.12em] text-text-muted";
const number = "font-display-condensed text-5xl font-bold leading-none tabular-nums";
const heading = "font-display-condensed text-3xl font-bold leading-none text-text-display";
const time = (s: number) => clock(s).padStart(5, "0");

function Retrato({ player, big = false }: { player: TimelinePlayer; big?: boolean }) {
  const url = player.heroPortrait ?? player.heroIcon;
  return (
    <span {...dicaHeroi(player.heroId, { focavel: false })} className={cn("relative block aspect-video overflow-hidden bg-bg-deep", !big && "border-b-2", player.team === "radiant" ? "border-play-primary" : "border-brand-text")}>
      {url ? <Image src={url} alt={player.heroName} unoptimized fill className="object-cover" /> : <span className="text-xs">{player.heroName}</span>}
    </span>
  );
}

export function Lances({ data, focus, sample, moments, active, onSelect }: Info & {
  moments: MomentoDoRelatorio[]; active: MomentoDoRelatorio; onSelect: (m: MomentoDoRelatorio) => void;
}) {
  const r = useTranslations("minhasPartidas");
  const player = data.players[focus];
  const exemplo = sample ? exemploDoReplay(data.matchId) : undefined;
  const assists = data.assists[focus];
  const kills = data.kills[focus];
  const deaths = data.deaths.filter(d => d.victim === focus && d.t <= active.time).length;
  const level = levelOf(data, focus, active.time);
  const lh = data.series.lh?.[focus]?.[Math.floor(active.time / 60)];
  const t = useTranslations("linhaTempo");
  return (
    <aside className="flex min-w-0 flex-col gap-3 lg:justify-between lg:gap-5">
      {player && <div className="hidden lg:block">
        <div className="relative overflow-hidden">
          <Retrato player={player} big />
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-linear-to-t from-bg-deep to-transparent px-3 pb-2">
            <h2 className="font-display-condensed text-4xl font-bold uppercase leading-none text-text-display">{player.heroName}</h2>
            {player.position && <p className="text-sm font-semibold text-gold-bright">{r(`posicao${player.position}`)}</p>}
          </div>
        </div>
        <p className="bg-bg-deep/50 px-3 pt-1 text-sm font-semibold tabular-nums text-text-muted">{time(active.time)}</p>
        <dl className="flex flex-wrap justify-between gap-x-3 border-b border-border-subtle bg-bg-deep/50 px-3 py-2 font-display-condensed text-xl font-bold leading-tight text-text-display">
          {data.deathsComplete && assists && kills && <div><dt className={label}>KDA</dt><dd>{countUntil(kills, active.time)} / {deaths} / {countUntil(assists, active.time)}</dd></div>}
          {level !== null && <div><dt className={label}>{t("metric.level")}</dt><dd>{level}</dd></div>}
          {lh !== undefined && <div><dt className={label}>LH</dt><dd>{lh}</dd></div>}
        </dl>
      </div>}
      <div role="group" aria-label={r("replayMomentos")} className="grid gap-2 max-lg:grid-cols-2">
        <h3 className={cn(label, "mb-1 hidden lg:block")}>{r("replayMomentos")}</h3>
        {moments.map(m => {
          const isDeath = m.key === "morte";
          const Icon = isDeath ? Skull : Coins;
          const chosen = active.key === m.key;
          return (
            <button type="button" key={m.key} aria-pressed={chosen} onClick={() => onSelect(m)}
              className={cn("flex min-h-14 min-w-0 items-center gap-2 border-l-[3px] bg-bg-elevated/65 px-2 py-2 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-gold-bright lg:min-h-16 lg:px-3",
                !chosen ? "border-transparent" : isDeath ? "border-brand-text bg-brand-primary/20" : "border-gold bg-gold/10")}>
              <Icon size={18} className={cn("hidden shrink-0 sm:block", isDeath ? "text-brand-text" : "text-gold-bright")} aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-1.5 gap-y-0.5 max-sm:flex-col max-sm:items-start text-sm font-semibold leading-tight text-text-display lg:text-base">
                {isDeath ? r(exemplo?.titulo ?? "replayDeath") : r("replayPace")}
                <time className={cn("font-display-condensed text-xl tabular-nums", isDeath ? "text-brand-text" : "text-gold-bright")}>{time(m.time)}</time>
              </span>
            </button>
          );
        })}
      </div>
      <div className="hidden space-y-2 lg:block">
        <h3 className={label}>{r("replayTeams")}</h3>
        <div className="grid grid-cols-5 gap-1">{data.players.map(p => <Retrato key={p.index} player={p} />)}</div>
      </div>
    </aside>
  );
}

function Morte({ info, exemplo }: { info: Extract<Leitura, { tipo: "morte" }>; exemplo: ReturnType<typeof exemploDoReplay> }) {
  const r = useTranslations("minhasPartidas");
  const { fora, autor, assistentes } = info;
  return (
    <>
      <h3 className={heading}>{r(exemplo?.pergunta ?? "replayRisk")}</h3>
      {fora !== null && <div className="border-y border-border-subtle py-3">
        <strong className={cn(number, "text-brand-text")}>{fora} s</strong>
        <p className="mt-1 font-semibold text-text-body">{r("replayOff")}</p>
      </div>}
      {autor && <div className="space-y-1">
        <div className="flex gap-1">
          {[autor, ...assistentes].map(p => <div key={p.index} className="w-12"><Retrato player={p} /></div>)}
        </div>
        <p className="font-semibold text-text-display">{r("replayKiller", { hero: autor.heroName })}</p>
        {assistentes.length > 0 && <p className="text-sm text-text-muted">{r("replayAssist", { heroes: assistentes.map(p => p.heroName).join(", ") })}</p>}
      </div>}
      <p className="leading-snug text-text-body">{r(exemplo?.dica ?? "replayCheck")}</p>
    </>
  );
}

function Farm({ info, serie, onSeek }: { info: Extract<Leitura, { tipo: "farm" }>; serie: number[]; onSeek: (t: number) => void }) {
  const r = useTranslations("minhasPartidas");
  const fmt = useFormatter();
  const ganhos = serie.slice(1, 11).map((valor, i) => valor - (serie[i] ?? 0));
  const pico = Math.max(1, ...ganhos);
  return (
    <>
      <h3 className={heading}>{r("replayGold10")}</h3>
      <div className="border-y border-border-subtle py-3">
        <strong className={cn(number, "text-gold-bright")}>{fmt.number(info.ouro)}</strong>
        {info.meta !== null && <p className="mt-1 font-semibold text-text-body">{r("replayTarget")}: {fmt.number(info.meta)}</p>}
        {info.depois !== null && <p className="mt-1 text-sm text-text-muted">{r("replayAfter")}: <b className="text-text-display">{fmt.number(info.depois)}</b></p>}
      </div>
      {ganhos.length === 10 && ganhos.every(Number.isFinite) && <div className="space-y-1">
        <p className={label}>{r("replaySteps")}</p>
        <div className="flex h-20 items-end gap-0.5" role="group" aria-label={r("replaySteps")}>
          {ganhos.map((v, i) => (
            <button key={i} type="button" onClick={() => onSeek(i * 60)}
              aria-label={r("replayMinute", { from: time(i * 60), to: time((i + 1) * 60), value: fmt.number(v) })}
              className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 text-xs tabular-nums text-text-muted hover:text-white focus-visible:outline-gold">
              <span className={cn("block w-full group-hover:bg-gold-bright", v === Math.min(...ganhos) ? "bg-brand-text" : "bg-gold/65")} style={{ height: Math.max(2, Math.round(v * 58 / pico)) }} />
              {i + 1}
            </button>
          ))}
        </div>
        <p className="mt-2 leading-snug text-text-body">{r("replayPerMinute")}</p>
      </div>}
    </>
  );
}

export function LeituraDoLance({ data, focus, sample, active, onReview, onSeek }: Info & {
  active: MomentoDoRelatorio; onReview: () => void; onSeek: (t: number) => void;
}) {
  const r = useTranslations("minhasPartidas");
  const info = lerLance(data, focus, active);
  if (!info) return null;
  return (
    <aside className="flex min-w-0 flex-col gap-4 border-t border-border-subtle pt-4 lg:justify-between lg:border-0 lg:pt-2">
      <section className="space-y-3" aria-live="polite" aria-atomic="true" data-report-insight={info.tipo}>
        <p className={cn(label, info.tipo === "morte" ? "text-brand-text" : "text-gold-bright")}>
          {r(info.tipo === "morte" ? "replayMorte" : "replayFarm", { time: time(active.time) })}
        </p>
        {info.tipo === "morte"
          ? <Morte info={info} exemplo={sample ? exemploDoReplay(data.matchId) : undefined} />
          : <Farm info={info} serie={data.series.gold?.[focus] ?? []} onSeek={onSeek} />}
      </section>
      <button type="button" onClick={onReview} className={cn(plate({ kind: "cta", block: true }), "gap-2")}>
        <Play size={17} aria-hidden="true" /> {r("replayRewind")}
      </button>
    </aside>
  );
}
