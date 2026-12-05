"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { TimeFrame } from "./time-frame";
import { AdvantageLegend, TimelineChart } from "./timeline-chart";
import type { TimelineApi } from "./use-timeline";

export function ReplayGraphOverlay({ data, api, onClose }: {
  data: TimelineData; api: TimelineApi; onClose: () => void;
}) {
  const t = useTranslations("linhaTempo");
  return (
    <section aria-label={t("replayOverlay")} className="absolute inset-x-2 bottom-16 z-[6] rounded border border-white/20 bg-bg-deep/95 p-2 sm:inset-x-auto sm:right-3 sm:w-[min(32rem,calc(100%-1.5rem))]">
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
    </section>
  );
}
