// O que vai na aba Gráficos do placar: a de sempre para todo mundo; para o admin, com a barra das versões em cima;
// com ?linha=a, b ou c, a versão escolhida da linha do tempo. Montado no servidor; o navegador recebe só dados.

import type { ReactNode } from "react";
import { renderPanel, type MatchData } from "@/components/match/match-panels";
import type { TimelineLab } from "@/lib/dota/timeline/lab";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { LabSwitch } from "./lab-switch";
import { TimelineLabView } from "./timeline-lab";

/** undefined deixa a aba de sempre. */
export function graphsPanelFor(lab: TimelineLab, data: MatchData, timeline: TimelineData | null): ReactNode | undefined {
  if (!lab.admin) return undefined;
  if (lab.variant && timeline) return <TimelineLabView variant={lab.variant} data={timeline} matchId={data.dotaMatchId} />;
  return (
    <div className="flex flex-col gap-3">
      <LabSwitch matchId={data.dotaMatchId} active={null} />
      {renderPanel("graphs", data)}
    </div>
  );
}
