"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { TimeFrame } from "./time-frame";
import { AdvantageLegend, TimelineChart } from "./timeline-chart";
import { ReplayChart } from "./replay-charts";
import type { TimelineApi } from "./use-timeline";

export function ReplayGraphOverlay({ data, api, onClose }: {
  data: TimelineData; api: TimelineApi; onClose: () => void;
}) {
  const t = useTranslations("linhaTempo");
  // A chance de vitória por minuto vem da reprodução do STRATZ (a conta dele); o .detl e o OpenDota não têm essa
  // série. Sem a reprodução guardada, o painel segue só com a vantagem de ouro e XP — nada é inventado.
  const winRates = data.replay?.winRates ?? null;
  return (
    <section aria-label={t("replayOverlay")} className="mt-2 w-full rounded border border-white/20 bg-bg-deep p-2">
      <div className="mb-5 flex items-center justify-between gap-1">
        <h3 className="font-display text-sm font-semibold text-text-display">{t("metric.advantage")}</h3>
        <button type="button" aria-label={t("hideReplayOverlay")} onClick={onClose} className="grid size-8 place-items-center rounded hover:bg-bg-elevated">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <TimeFrame api={api} left={44} right={8} label={t("sliderAria")}>
        <TimelineChart data={data} api={{ ...api, metric: "advantage" }} height={96} future="fade" />
      </TimeFrame>
      <AdvantageLegend />
      {winRates && winRates.length > 1 && (
        <div className="mt-6">
          <h4 className="mb-5 font-display text-sm font-semibold text-text-display">{t("metric.chance")}</h4>
          <TimeFrame api={api} left={44} right={8} label={t("sliderAria")} hideSlider>
            <ReplayChart data={data} api={{ ...api, metric: "chance" }} height={96} />
          </TimeFrame>
        </div>
      )}
    </section>
  );
}
