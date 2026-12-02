"use client";

// O cartão de cada jogador na aba MMR: a identidade completa (foto com o nível, herói, medalha, redes), o MMR que a
// partida deu ou tirou e as barras que explicam a nota: o impacto (60%) e a execução por função (40%). O mouse em
// cada barra mostra a fonte e o peso.

import Image from "next/image";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MmrPlayerBreakdown } from "@/app/partida/mmr-actions";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { MvpBadge } from "@/components/ui/mvp-badge";
import { SeasonRankMedal } from "@/components/ui/season-rank-medal";
import { RoleIcon } from "@/components/match/role-icon";
import { SocialIconsRow } from "@/components/profile/social-icons-row";
import { Tooltip } from "@/components/ui/tooltip";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { EMPTY } from "@/components/match/shared";

// Os nomes de cada parte da nota (espelham PERF_PROFILES).
const COMPONENT_KEY: Record<string, string> = {
  teamfight_participation: "compTeamfight",
  hero_damage_per_min: "compHeroDamage",
  tower_damage: "compTowerDamage",
  hero_healing_per_min: "compHealing",
  wards: "compWards",
  gold_per_min: "compGold",
};

// De onde vem cada métrica e como ela é medida (o texto do mouse na barra).
const METRIC_KEYS: Record<string, { source: string; how: string }> = {
  teamfight_participation: { source: "srcReplay", how: "howTeamfight" },
  hero_damage_per_min: { source: "srcBenchmark", how: "howHeroDamage" },
  tower_damage: { source: "srcBenchmark", how: "howTowerDamage" },
  hero_healing_per_min: { source: "srcBenchmark", how: "howHealing" },
  gold_per_min: { source: "srcBenchmark", how: "howGold" },
  wards: { source: "srcReplay", how: "howWards" },
};

const BAR_ROW = "grid grid-cols-[9rem_minmax(0,1fr)_2.5rem] items-center gap-2";

function TipText({ title, body, note }: { title: string; body: string; note?: string }) {
  return (
    <span className="block max-w-[16rem] text-left">
      <span className="font-display text-[0.65rem] font-bold uppercase tracking-wide text-gold">{title}</span>
      <span className="mt-1 block font-body text-xs leading-snug text-text-body">{body}</span>
      {note && <span className="mt-1 block font-body text-[0.65rem] text-text-faded">{note}</span>}
    </span>
  );
}

function Bar({ label, value, tip, fill }: { label: ReactNode; value: number; tip: ReactNode; fill: string }) {
  const pct = Math.round(value * 100);
  return (
    <li className={BAR_ROW}>
      <Tooltip side="top" align="start" content={tip}>
        <span className="cursor-help truncate underline decoration-dotted decoration-text-faded/50 underline-offset-2">{label}</span>
      </Tooltip>
      <span className="h-1.5 overflow-hidden rounded-sm bg-bg-deep">
        <span className={cn("block h-full", fill)} style={{ width: `${pct}%` }} />
      </span>
      <span className="text-right font-body text-xs tabular-nums text-text-body">{pct}%</span>
    </li>
  );
}

function Identity({ p, isMvp }: { p: MmrPlayerBreakdown; isMvp: boolean }) {
  const t = useTranslations("scoreboard");
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="relative isolate shrink-0">
        <XpAvatarRing src={p.avatar ?? undefined} alt={p.name} fallback={p.name.slice(0, 2).toUpperCase()} level={p.level} pct={p.xpPct} size={40} />
        {p.heroImage && (
          <span {...dicaHeroi(p.heroId)} className="absolute -right-1 -top-1 rounded-sm">
            <Image src={p.heroImage} alt={p.heroName ?? ""} width={20} height={20} unoptimized className="block size-5 rounded-sm object-cover ring-1 ring-bg-deep" />
          </span>
        )}
      </span>
      {p.seasonMmr != null && <SeasonRankMedal mmr={p.seasonMmr} position={p.seasonPosition} size="sm" className="shrink-0" />}
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-body text-sm font-semibold text-text-display">{p.name}</span>
          {isMvp && <MvpBadge inline width={30} />}
        </div>
        <div className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.08em] text-text-muted">
          <RoleIcon slot={p.positionSlot} size={14} label={t(`pos${Math.min(5, Math.max(1, p.positionSlot))}`)} />
          <span className="truncate">{p.heroName ?? EMPTY}</span>
        </div>
        {p.socialLinks && <SocialIconsRow links={p.socialLinks} onlyLinked size={12} className="mt-1 flex items-center gap-2" />}
      </div>
    </div>
  );
}

function Delta({ p, pending }: { p: MmrPlayerBreakdown; pending: boolean }) {
  const t = useTranslations("scoreboard");
  const up = (p.delta ?? 0) >= 0;
  return (
    <div className="shrink-0 text-right">
      {pending || p.delta == null ? (
        <span className="font-body text-sm text-text-faded">{EMPTY}</span>
      ) : (
        <span className={cn("inline-flex items-center gap-1 font-display-condensed text-[1.75rem] leading-none tabular-nums", up ? "text-play-primary" : "text-brand-text")}>
          {up ? <TrendingUp size={16} aria-hidden="true" /> : <TrendingDown size={16} aria-hidden="true" />}
          {up ? "+" : ""}
          {p.delta}
        </span>
      )}
      <p className="font-display text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-text-faded">
        {t("mmrPerfAbbr")} <span className="text-gold">{Math.round(p.perfScore * 100)}%</span>
      </p>
    </div>
  );
}

export function MmrPlayerCard({ p, pending, isMvp }: { p: MmrPlayerBreakdown; pending: boolean; isMvp: boolean }) {
  const t = useTranslations("scoreboard");
  const impactLabel = (
    <span className="font-display text-[0.7rem] font-bold uppercase tracking-[0.08em] text-gold">
      {t("mmrImpactLabel")} <span className="font-body font-normal normal-case text-text-faded">· 60%</span>
    </span>
  );
  return (
    <li className={cn("rounded-sm border bg-bg-deep/40 p-3", isMvp ? "border-border-gold bg-gold/[0.04]" : "border-border-subtle/70")}>
      <div className="flex items-center gap-3">
        <Identity p={p} isMvp={isMvp} />
        <Delta p={p} pending={pending} />
      </div>
      <ul className="mt-3 space-y-1 border-t border-border-subtle/60 pt-2.5">
        <Bar label={impactLabel} value={p.impact} fill="bg-gold" tip={<TipText title={t("mmrImpactTooltipTitle")} body={t("mmrImpactTooltipBody")} />} />
      </ul>
      {p.components.length > 0 ? (
        <>
          <p className="mb-1 mt-2.5 font-display text-[0.65rem] font-bold uppercase tracking-[0.1em] text-text-faded">{t("mmrExecTitle")}</p>
          <ul className="space-y-1">
            {p.components.map((c) => {
              const info = METRIC_KEYS[c.key];
              const name = COMPONENT_KEY[c.key];
              const label = <span className="font-body text-[0.7rem] text-text-muted">{name ? t(name) : c.key} <span className="text-text-faded">· {c.weight}x</span></span>;
              const tip = info ? <TipText title={t(info.source)} body={t(info.how)} note={t("mmrWeightNote", { weight: c.weight })} /> : c.key;
              return <Bar key={c.key} label={label} value={c.value} fill="bg-brand-primary" tip={tip} />;
            })}
          </ul>
        </>
      ) : (
        <p className="mt-2 font-body text-[0.7rem] text-text-faded">{t("mmrNoDetailedStats")}</p>
      )}
    </li>
  );
}
