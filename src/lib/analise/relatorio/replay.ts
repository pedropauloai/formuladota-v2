import { momentoAlvo } from "@/lib/dota/timeline/replay-links";
import type { TimelineData } from "@/lib/dota/timeline/types";
import type { RelatorioPartida } from "./tipos";

export interface MomentoDoRelatorio {
  key: "morte" | "farm";
  /** Instante do fato, diferente do ponto de entrada no replay. */
  time: number;
  start: number;
}

export interface ReplayDoRelatorio {
  timeline: TimelineData;
  url: string | null;
  focus: number;
  ready3d: boolean;
  moments: MomentoDoRelatorio[];
}

export function momentosDoRelatorio(relatorio: RelatorioPartida, timeline: TimelineData, focus: number): MomentoDoRelatorio[] {
  const own = timeline.deaths.filter(d => d.victim === focus);
  const featured = relatorio.resumo.erros.find(c => c.regra === "morte" && c.segundo !== null);
  const death = own.find(d => featured && Math.abs(d.t - (featured.segundo ?? -100)) < 2) ?? own[0];
  const output: MomentoDoRelatorio[] = [];
  if (death && Number.isFinite(death.t) && death.t >= 0 && death.t <= timeline.durationSec) {
    output.push({ key: "morte", time: death.t, start: momentoAlvo(death.t) });
  }
  if (timeline.durationSec >= 600 && Number.isFinite(timeline.series.gold?.[focus]?.[10])) {
    output.push({ key: "farm", time: 600, start: momentoAlvo(600) });
  }
  return output;
}
