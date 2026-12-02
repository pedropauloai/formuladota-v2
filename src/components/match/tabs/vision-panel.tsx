// Resumo de visão: observadoras e sentinelas colocadas e destruídas, e os acampamentos stackados (controle de mapa).

import type { PlayerFull } from "@/lib/dota/match-stats";
import { StatTable, type StatColumn } from "@/components/match/shared";

const COLUMNS: StatColumn[] = [
  { labelKey: "colVisObsPlaced", dica: "observerPlaced", render: (p) => p.vision.obsPlaced, accent: "text-gold" },
  { labelKey: "colVisSentries", dica: "sentryPlaced", render: (p) => p.vision.senPlaced },
  { labelKey: "colVisObsKilled", dica: "observerKilled", render: (p) => p.vision.observerKills },
  { labelKey: "colVisSentriesKilled", dica: "sentryKilled", render: (p) => p.vision.sentryKills },
  { labelKey: "colVisCamps", dica: "campsStacked", render: (p) => p.performance.campsStacked },
  { labelKey: "colVisCreepStack", dica: "creepsStacked", render: (p) => p.performance.creepsStacked },
];

export function VisionPanel({ players }: { players: PlayerFull[] }) {
  return <StatTable players={players} columns={COLUMNS} numCol="w-[12%]" />;
}
