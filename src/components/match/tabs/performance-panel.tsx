// Aba Performance: a rota, a eficiência, a participação em lutas, o APM e os abates de mapa (neutros, Roshan,
// torres), as runas, os buybacks e os stuns de cada jogador.

import type { PlayerFull } from "@/lib/dota/match-stats";
import { EMPTY, StatTable, fmtPct, type StatColumn } from "@/components/match/shared";

const COLUMNS: StatColumn[] = [
  { labelKey: "colPerfLane", dica: "lane", render: (p) => p.performance.laneName ?? EMPTY, text: "w-32" },
  { labelKey: "colPerfEff", dica: "laneEfficiency", render: (p) => (p.performance.laneEfficiencyPct != null ? `${p.performance.laneEfficiencyPct}%` : EMPTY) },
  { labelKey: "colPerfTeamfight", dica: "teamfight", render: (p) => fmtPct(p.performance.teamfightPct), accent: "text-gold" },
  { labelKey: "colPerfApm", dica: "apm", render: (p) => p.performance.apm ?? EMPTY },
  { labelKey: "colPerfNeutrals", dica: "neutralKills", render: (p) => p.performance.neutralKills },
  { labelKey: "colPerfRoshan", dica: "roshanKills", render: (p) => p.performance.roshanKills },
  { labelKey: "colPerfTowers", dica: "towerKills", render: (p) => p.performance.towerKills },
  { labelKey: "colPerfRunes", dica: "runes", render: (p) => p.performance.runePickups },
  { labelKey: "colPerfBuyback", dica: "buybacks", render: (p) => p.performance.buybackCount },
  { labelKey: "colPerfStuns", dica: "stuns", render: (p) => p.performance.stuns },
];

export function PerformancePanel({ players }: { players: PlayerFull[] }) {
  return <StatTable players={players} columns={COLUMNS} numCol="w-20" />;
}
