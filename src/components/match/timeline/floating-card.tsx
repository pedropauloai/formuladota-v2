"use client";

// O cartão do instante que segue o cursor: o minuto, a subpágina e os 10 jogadores na ordem do valor naquele
// segundo (o nível, na subpágina Nível), com quem está no box (morto) e quanto falta para voltar. Com dois heróis em
// foco, a diferença entre eles. Nas do time, as duas vantagens ou a chance de vitória.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { advantageAt, clock, isTeamMetric, playerAt } from "@/lib/dota/timeline/instant";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { chanceAt, metricRanking } from "@/lib/dota/timeline/with-replay";
import { cn } from "@/lib/utils";
import { useNumberFormats } from "./format";
import { useFrame } from "./time-frame";
import type { TimelineApi } from "./use-timeline";

const CARD_WIDTH = 236;

// As duas vantagens no instante, cada uma com a cor da linha dela e o time que está na frente.
const TEAM_ROWS = [
  { key: "gold", label: "cardGold", swatch: "bg-gold" },
  { key: "xp", label: "cardXp", swatch: "bg-info" },
] as const;

function TeamRows({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const adv = advantageAt(data, api.t);
  return (
    <ul className="space-y-1.5 px-2.5 py-2">
      {TEAM_ROWS.map((row) => {
        const value = adv[row.key];
        if (value === null) return null;
        const team = value >= 0 ? "radiant" : "dire";
        return (
          <li key={row.key} className="flex items-center gap-2">
            <span aria-hidden="true" className={cn("h-0.5 w-2.5 shrink-0 rounded-full", row.swatch)} />
            <span className="min-w-0 flex-1 truncate font-body text-[0.75rem] text-text-body">{t(row.label)}</span>
            <span className={cn("font-display text-[0.62rem] font-semibold uppercase tracking-[0.1em]", team === "radiant" ? "text-play-primary" : "text-brand-text")}>
              {t(team)}
            </span>
            <span className="font-display-condensed text-xl leading-none tabular-nums text-text-display">{fmt.signed(Math.abs(value))}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** A chance de vitória do time que está na frente no instante, a do STRATZ. */
function ChanceRow({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const chance = chanceAt(data, api.t);
  if (chance === null) return null;
  const team = chance >= 0.5 ? "radiant" : "dire";
  return (
    <div className="flex items-center gap-2 px-2.5 py-2">
      <span className={cn("min-w-0 flex-1 font-display text-[0.7rem] font-semibold uppercase tracking-[0.1em]", team === "radiant" ? "text-play-primary" : "text-brand-text")}>
        {t(team)}
      </span>
      <span className="font-display-condensed text-xl leading-none tabular-nums text-text-display">{Math.round((team === "radiant" ? chance : 1 - chance) * 100)}%</span>
    </div>
  );
}

function PlayerRows({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const rows = metricRanking(data, api.metric, api.t);
  return (
    <ul className="py-1">
      {rows.map((r) => {
        const p = data.players[r.index];
        const state = playerAt(data, r.index, api.t);
        const focus = api.selected.includes(r.index);
        return (
          <li key={r.index} className={cn("flex h-5 items-center gap-2 px-2.5", focus && "bg-bg-elevated", api.selected.length > 0 && !focus && "opacity-45")}>
            <span className="h-0.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p?.color }} aria-hidden="true" />
            {p?.heroIcon && <Image src={p.heroIcon} alt="" width={16} height={16} unoptimized className="size-4 shrink-0 rounded-sm" />}
            <span className="min-w-0 flex-1 truncate font-body text-[0.75rem] text-text-body">{p?.heroName}</span>
            {state.respawnIn !== null && (
              <span className="rounded-[2px] bg-brand-primary px-1 font-display text-[0.58rem] font-bold leading-4 tracking-[0.08em] text-text-display">
                {t("box", { s: state.respawnIn })}
              </span>
            )}
            <span className="font-body text-[0.75rem] font-semibold tabular-nums text-text-display">{fmt.full(r.value)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function CompareRow({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const fmt = useNumberFormats();
  // A comparação é de dois: com três ou mais heróis acesos, o cartão só destaca os escolhidos.
  const [a, b] = api.selected;
  if (api.selected.length !== 2 || a === undefined || b === undefined || isTeamMetric(api.metric)) return null;
  const rows = metricRanking(data, api.metric, api.t);
  const value = (i: number) => rows.find((r) => r.index === i)?.value ?? 0;
  return (
    <div className="flex items-center justify-between border-t border-border-subtle/60 px-2.5 py-1.5 font-body text-[0.75rem]">
      <span className="truncate text-text-muted">
        {data.players[a]?.heroName} x {data.players[b]?.heroName}
      </span>
      <span className="font-semibold tabular-nums text-gold-bright">{fmt.signed(value(a) - value(b))}</span>
    </div>
  );
}

/**
 * Fica à direita do cursor, por cima do que ainda não aconteceu (apagado). Sem espaço ali, com o mouse andando passa
 * para a esquerda do cursor; parado no fim, vai para o alto à esquerda, onde as linhas ainda são baixas.
 */
export function FloatingCard({ data, api, follow }: { data: TimelineData; api: TimelineApi; follow: boolean }) {
  const t = useTranslations("linhaTempo");
  const scale = useFrame();
  const x = scale.xOf(api.t);
  const fitsRight = x + 16 + CARD_WIDTH <= scale.width;
  const left = fitsRight ? x + 16 : follow ? x - 16 - CARD_WIDTH : scale.left + 10;
  return (
    <div
      className="pointer-events-none absolute top-2 z-[var(--z-elevated)] overflow-hidden rounded-sm border border-border-strong bg-bg-deep/95 shadow-[0_10px_28px_var(--color-bg-deep)]"
      style={{ left, width: CARD_WIDTH }}
    >
      <div className="flex items-baseline justify-between border-b border-border-subtle/60 px-2.5 py-1.5">
        <span className="font-display-condensed text-xl leading-none tabular-nums text-gold-bright">{clock(api.t)}</span>
        <span className="font-display text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-text-faded">{t(`metric.${api.metric}`)}</span>
      </div>
      {api.metric === "chance" ? <ChanceRow data={data} api={api} /> : isTeamMetric(api.metric) ? <TeamRows data={data} api={api} /> : <PlayerRows data={data} api={api} />}
      <CompareRow data={data} api={api} />
    </div>
  );
}
