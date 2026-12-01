"use client";

// A torre de posições da corrida (versão C), como a de uma transmissão de corrida: os 10 na ordem do valor no
// instante, a distância para o da frente, quantas posições ganhou ou perdeu no último minuto e quem está no box
// (morto, com o tempo para voltar). As linhas trocam de lugar deslizando quando alguém ultrapassa.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import { playerAt, rankingAt, worthKey, isTeamMetric, seriesValueAt } from "@/lib/dota/timeline/instant";
import type { SeriesKey, TimelineData } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { useNumberFormats } from "./format";
import type { TimelineApi } from "./use-timeline";

const ROW = 34;

function seriesFor(data: TimelineData, api: TimelineApi): SeriesKey {
  if (api.metric === "xpAdvantage") return "xp";
  return isTeamMetric(api.metric) ? worthKey(data) : (api.metric as SeriesKey);
}

function Delta({ value }: { value: number }) {
  if (value === 0) return <span className="w-5" aria-hidden="true" />;
  const up = value > 0;
  return (
    <span className={cn("flex w-5 items-center font-body text-[0.65rem] font-semibold tabular-nums", up ? "text-play-primary" : "text-brand-text")}>
      {up ? <ChevronUp size={11} aria-hidden="true" /> : <ChevronDown size={11} aria-hidden="true" />}
      {Math.abs(value)}
    </span>
  );
}

function TeamTotals({ data, api, series }: { data: TimelineData; api: TimelineApi; series: SeriesKey }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const total = (team: "radiant" | "dire") =>
    data.players.filter((p) => p.team === team).reduce((sum, p) => sum + (seriesValueAt(data, series, p.index, api.t) ?? 0), 0);
  return (
    <ul className="flex flex-col gap-1">
      {(["radiant", "dire"] as const).map((team) => (
        <li key={team} className="flex items-center justify-between rounded-sm bg-bg-deep/60 px-3 py-2">
          <span className={cn("font-display-condensed text-lg uppercase leading-none", team === "radiant" ? "text-play-primary" : "text-brand-text")}>{t(team)}</span>
          <span className="font-display-condensed text-2xl leading-none tabular-nums text-gold">{fmt.full(total(team))}</span>
        </li>
      ))}
    </ul>
  );
}

export function RaceTower({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  const series = seriesFor(data, api);
  if (isTeamMetric(api.metric)) return <TeamTotals data={data} api={api} series={series} />;
  const rows = rankingAt(data, series, api.t);
  const before = new Map(rankingAt(data, series, Math.max(0, api.t - 60)).map((r) => [r.index, r.rank]));
  return (
    <ol className="relative" style={{ height: rows.length * ROW }} aria-label={t("raceAria", { metric: t(`metric.${api.metric}`) })}>
      {rows.map((r) => {
        const p = data.players[r.index];
        const box = playerAt(data, r.index, api.t).respawnIn;
        const order = api.selected.indexOf(r.index);
        return (
          <li key={r.index} className="absolute inset-x-0 transition-transform duration-(--motion-duration-standard) ease-(--motion-ease-snappy) motion-reduce:transition-none" style={{ transform: `translateY(${(r.rank - 1) * ROW}px)`, height: ROW - 2 }}>
            <button
              type="button"
              aria-pressed={order !== -1}
              onClick={() => api.toggle(r.index)}
              className={cn(
                "flex size-full items-center gap-2 rounded-sm bg-bg-deep/55 pr-2 text-left ring-1 ring-transparent transition-colors duration-(--motion-duration-micro) hover:bg-bg-elevated",
                order === 0 && "ring-gold-bright",
                order === 1 && "ring-text-display",
                api.selected.length > 0 && order === -1 && "opacity-50",
              )}
            >
              <span className="w-6 shrink-0 text-right font-display-condensed text-lg leading-none tabular-nums text-text-muted">{r.rank}</span>
              <span className="h-5 w-1 shrink-0 rounded-full" style={{ backgroundColor: p?.color }} aria-hidden="true" />
              {p?.heroIcon && <Image src={p.heroIcon} alt="" width={22} height={22} unoptimized className={cn("size-[22px] shrink-0 rounded-sm", box !== null && "grayscale")} />}
              <span className={cn("min-w-0 flex-1 truncate font-body text-[0.8rem]", box !== null ? "text-text-faded" : "text-text-display")}>{p?.heroName}</span>
              <Delta value={(before.get(r.index) ?? r.rank) - r.rank} />
              <span className="w-[4.25rem] shrink-0 text-right font-body text-[0.8rem] font-semibold tabular-nums text-gold">{fmt.full(r.value)}</span>
              <span className="w-16 shrink-0 text-right font-body text-[0.7rem] tabular-nums text-text-faded">
                {box !== null ? (
                  <span className="rounded-sm bg-brand-primary px-1 py-px font-display text-[0.6rem] font-bold tracking-[0.1em] text-text-display">{t("box", { s: box })}</span>
                ) : r.gapAhead === null ? "" : fmt.signed(-r.gapAhead)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
