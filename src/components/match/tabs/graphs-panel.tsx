// Aba Gráficos: a linha do tempo da partida (um gráfico só com subpáginas, o tempo no mouse, o minimapa do instante
// e os heróis para foco e comparação). Sem a análise do replay não há série por minuto, e a aba diz isso.

import { useTranslations } from "next-intl";
import { Panel } from "@/components/v2";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { TimelinePanel } from "@/components/match/timeline/timeline-panel";

export function GraphsPanel({ timeline, replay }: { timeline: TimelineData | null; replay: string | null }) {
  const t = useTranslations("scoreboard");
  if (!timeline) {
    return (
      <Panel className="px-5 py-10 text-center">
        <p className="font-body text-sm text-text-muted">{t("graphNoSeries")}</p>
      </Panel>
    );
  }
  return <TimelinePanel data={timeline} replayUrl={replay} />;
}
