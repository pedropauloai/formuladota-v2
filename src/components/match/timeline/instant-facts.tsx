"use client";

// O que o minimapa não diz sozinho no instante: o Roshan (vivo, abatido por quem e quando), com quem está a Aegis,
// quantas torres cada time ainda tem de pé e a luta que está acontecendo, com o placar e o ouro dela.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Shield, Swords, TowerControl } from "lucide-react";
import { buildingsAt, clock, fightAt, roshanAt } from "@/lib/dota/timeline/instant";
import type { Team, TimelineData } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { useNumberFormats } from "./format";

const ROW = "flex min-h-7 flex-wrap items-center gap-x-2 gap-y-0.5 py-1 font-body text-[0.8rem] leading-tight text-text-body";
const DOT: Record<Team, string> = { radiant: "bg-play-primary", dire: "bg-brand-primary" };

function RoshanLine({ data, t }: { data: TimelineData; t: number }) {
  const tr = useTranslations("linhaTempo");
  const r = roshanAt(data, t);
  const holder = r.aegis ? data.players[r.aegis.player] : null;
  const text =
    r.state === "alive" || r.killedAt === null
      ? tr("roshanAlive")
      : r.state === "maybe"
        ? tr("roshanMaybe")
        : tr("roshanDead", { team: tr(r.killedBy === "dire" ? "dire" : "radiant"), time: clock(r.killedAt) });
  return (
    <>
      <div className={ROW}>
        <Shield size={14} className={cn("shrink-0", r.state === "alive" ? "text-gold-bright" : "text-text-faded")} aria-hidden="true" />
        <span className="min-w-0 flex-1">{text}</span>
      </div>
      {holder && (
        <div className={cn(ROW, "text-gold-bright")}>
          {holder.heroIcon && (
            <span {...dicaHeroi(holder.heroId)} className="shrink-0 rounded-sm">
              <Image src={holder.heroIcon} alt={holder.heroName} width={16} height={16} unoptimized className="block size-4 rounded-sm" />
            </span>
          )}
          <span className="min-w-0 flex-1">{tr("aegisWith", { hero: holder.heroName })}</span>
        </div>
      )}
    </>
  );
}

function TowersLine({ data, t }: { data: TimelineData; t: number }) {
  const tr = useTranslations("linhaTempo");
  const { standing } = buildingsAt(data, t);
  const count = (team: Team) => standing.filter((b) => b.team === team && b.kind === "tower").length;
  return (
    <div className={ROW}>
      <TowerControl size={14} className="shrink-0 text-text-faded" aria-hidden="true" />
      <span>{tr("towersStanding")}</span>
      <span className="ml-auto flex items-center gap-3 font-display-condensed text-base tabular-nums text-text-display">
        {(["radiant", "dire"] as const).map((team) => (
          <span key={team} className="flex items-center gap-1.5" aria-label={tr(team)}>
            <span className={cn("size-2 rounded-sm", DOT[team])} aria-hidden="true" />
            {count(team)}
          </span>
        ))}
      </span>
    </div>
  );
}

function FightLine({ data, t }: { data: TimelineData; t: number }) {
  const tr = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const fight = fightAt(data, t);
  if (!fight) return null;
  return (
    <div className={cn(ROW, "text-gold-bright")}>
      <Swords size={14} className="shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">{tr("fightNow", { radiant: fight.direDeaths, dire: fight.radiantDeaths })}</span>
      <span className="ml-auto whitespace-nowrap tabular-nums">
        {tr("fightGold", { gold: fmt.full(Math.abs(fight.goldSwing)), team: tr(fight.goldSwing >= 0 ? "radiant" : "dire") })}
      </span>
    </div>
  );
}

export function InstantFacts({ data, t, className }: { data: TimelineData; t: number; className?: string }) {
  return (
    <div className={cn("flex flex-col divide-y divide-border-subtle/60", className)}>
      <RoshanLine data={data} t={t} />
      <TowersLine data={data} t={t} />
      <FightLine data={data} t={t} />
    </div>
  );
}
