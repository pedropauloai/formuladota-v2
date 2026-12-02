"use client";

// Os comandos da linha do tempo: as subpáginas do gráfico (placas de aba) e o tocar e pausar com os passos de
// 10 segundos e o relógio do instante.

import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { plate } from "@/components/v2";
import { clock } from "@/lib/dota/timeline/instant";
import type { MetricId } from "@/lib/dota/timeline/types";
import { dicaEstatistica } from "@/lib/dota/dicas/alvo";
import type { IdEstatistica } from "@/lib/dota/dicas/estatisticas";
import { cn } from "@/lib/utils";
import type { TimelineApi } from "./use-timeline";

// A dica de mouse de cada aba do gráfico: o nome do jogo e o que a métrica mede.
const DICA_METRICA: Record<MetricId, IdEstatistica> = {
  networth: "netWorth",
  gold: "gold",
  lh: "lastHits",
  damage: "heroDamage",
  healing: "heroHealing",
  advantage: "advantage",
  level: "levelOverTime",
  chance: "winChance",
};

export function MetricTabs({ metrics, api, compact = false, className }: { metrics: MetricId[]; api: TimelineApi; compact?: boolean; className?: string }) {
  const t = useTranslations("linhaTempo");
  return (
    <div role="tablist" aria-label={t("metricsAria")} className={cn("flex flex-wrap gap-1", className)}>
      {metrics.map((m) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={api.metric === m}
          onClick={() => api.setMetric(m)}
          {...dicaEstatistica(DICA_METRICA[m], { focavel: false })}
          className={cn(plate({ kind: "tab" }), compact ? "min-h-8 px-2.5 text-[0.95rem]" : "min-h-9 px-3 text-base")}
        >
          {t(`metric.${m}`)}
        </button>
      ))}
    </div>
  );
}

const ICON_BUTTON = "min-h-9 min-w-9 px-0";

export function PlayControls({ api, className }: { api: TimelineApi; className?: string }) {
  const t = useTranslations("linhaTempo");
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <button type="button" onClick={() => api.step(-10)} aria-label={t("back10")} title={t("back10")} className={cn(plate({ kind: "ghost", small: true }), ICON_BUTTON)}>
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={api.togglePlay}
        aria-label={api.playing ? t("pause") : t("play")}
        title={api.playing ? t("pause") : t("play")}
        className={cn(plate({ kind: "ghost", small: true }), ICON_BUTTON, "min-w-11 text-gold-bright")}
      >
        {api.playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
      </button>
      <button type="button" onClick={() => api.step(10)} aria-label={t("fwd10")} title={t("fwd10")} className={cn(plate({ kind: "ghost", small: true }), ICON_BUTTON)}>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
      <span className="ml-2 font-display-condensed text-xl leading-none tabular-nums text-text-display">
        {clock(api.t)}
        <span className="text-text-faded"> / {clock(api.end)}</span>
      </span>
      {api.locked && !api.playing && (
        <button
          type="button"
          onClick={api.release}
          aria-label={t("releaseAria")}
          title={t("releaseAria")}
          className={cn(plate({ kind: "ghost", small: true }), "ml-1 min-h-7 gap-1 px-2 font-display text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-text-muted")}
        >
          {t("paused")}
          <X size={12} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
