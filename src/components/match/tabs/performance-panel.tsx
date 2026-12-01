// Aba Performance: a rota, a eficiência, a participação em lutas, o APM e os abates de mapa (neutros, Roshan,
// torres), as runas, os buybacks e os stuns de cada jogador.

import type { PlayerFull } from "@/lib/dota/match-stats";
import { EMPTY, StatTable, fmtPct, type StatColumn } from "@/components/match/shared";

const COLUMNS: StatColumn[] = [
  { labelKey: "colPerfLane", render: (p) => p.performance.laneName ?? EMPTY, text: "w-32" },
  { labelKey: "colPerfEff", render: (p) => (p.performance.laneEfficiencyPct != null ? `${p.performance.laneEfficiencyPct}%` : EMPTY) },
  { labelKey: "colPerfTeamfight", render: (p) => fmtPct(p.performance.teamfightPct), accent: "text-gold" },
  { labelKey: "colPerfApm", render: (p) => p.performance.apm ?? EMPTY },
  { labelKey: "colPerfNeutrals", render: (p) => p.performance.neutralKills },
  { labelKey: "colPerfRoshan", render: (p) => p.performance.roshanKills },
  { labelKey: "colPerfTowers", render: (p) => p.performance.towerKills },
  { labelKey: "colPerfRunes", render: (p) => p.performance.runePickups },
  { labelKey: "colPerfBuyback", render: (p) => p.performance.buybackCount },
  { labelKey: "colPerfStuns", render: (p) => p.performance.stuns },
];

export function PerformancePanel({ players }: { players: PlayerFull[] }) {
  return <StatTable players={players} columns={COLUMNS} numCol="w-20" />;
}
