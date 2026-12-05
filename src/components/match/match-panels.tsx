// O painel de cada aba do placar, montado no servidor: as abas chegam ao navegador como elementos prontos e só a
// troca de aba roda lá. Os painéis com mouse e estado (mapas, presença, gráficos, MMR) são do navegador e recebem
// só dados.

import type { ReactNode } from "react";
import type { PlayerFull } from "@/lib/dota/match-stats";
import type { Ward } from "@/lib/dota/match-vision";
import type { TimelineData } from "@/lib/dota/timeline/types";
import type { PlayerHeatmap } from "@/lib/dota/match-heatmap";
import type { ObjectiveEvent, TeamfightView, DraftPick } from "@/lib/dota/match-objectives";
import type { MatchTabId } from "@/lib/dota/match-tabs";
import { MatchScoreboard } from "@/components/match/match-scoreboard";
import { splitTeams } from "@/components/match/shared";
import { PerformancePanel } from "@/components/match/tabs/performance-panel";
import { TimelinePanel } from "@/components/match/timeline/timeline-panel";
import { GraphsPanel } from "@/components/match/tabs/graphs-panel";
import { BuildsPanel } from "@/components/match/tabs/builds-panel";
import { CombatPanel } from "@/components/match/tabs/combat-panel";
import { MapsPanel } from "@/components/match/tabs/maps-panel";
import { HeatmapPanel } from "@/components/match/tabs/heatmap-panel";
import { BenchmarksPanel } from "@/components/match/tabs/benchmarks-panel";
import { TeamfightsPanel } from "@/components/match/tabs/teamfights-panel";
import { ObjectivesPanel } from "@/components/match/tabs/objectives-panel";
import { DraftPanel } from "@/components/match/tabs/draft-panel";
import { MmrPanel } from "@/components/match/tabs/mmr-panel";

export interface MatchData {
  players: PlayerFull[];
  /** A linha do tempo da aba Gráficos; null sem a análise do replay (sem série por minuto). */
  timeline: TimelineData | null;
  /** O endereço da reprodução do STRATZ que a aba Gráficos busca ao abrir; só a partida com a galera tem. */
  replay?: string | null;
  /** A imagem do minimapa do patch da partida (abas Mapas, Presença e Gráficos). */
  minimap: string;
  wards: Ward[];
  objectives: ObjectiveEvent[];
  teamfights: TeamfightView[];
  draft: { radiant: DraftPick[]; dire: DraftPick[] };
  radiantWin: boolean | null;
  /** dota_match_id (a URL da partida): a aba MMR pergunta o estado por ele. */
  dotaMatchId: string;
  /** O MVP da partida (a coroa no placar). null = sem MVP. */
  mvpUserId: string | null;
  /** O mapa de calor de cada jogador: a aba Presença. */
  heatmaps: PlayerHeatmap[];
  /** Só estas abas, na ordem da barra (a partida com a galera mostra só as com dado, sem a de MMR). Sem a lista, todas. */
  tabs?: readonly MatchTabId[];
  /** A coluna de MMR no placar (a partida com a galera não tem MMR). */
  showMmr?: boolean;
}

export const TAB_LABEL: Record<MatchTabId, string> = {
  overview: "tabOverview",
  mmr: "tabMmr",
  performance: "tabPerformance",
  graphs: "tabGraphs",
  replay: "tabReplay",
  builds: "tabBuilds",
  combat: "tabCombat",
  maps: "tabMaps",
  presence: "tabPresence",
  teamfights: "tabTeamfights",
  objectives: "tabObjectives",
  draft: "tabDraft",
  benchmarks: "tabBenchmarks",
};

export function renderPanel(id: MatchTabId, d: MatchData, showReplay3D = false): ReactNode {
  switch (id) {
    case "overview": {
      const { radiant, dire } = splitTeams(d.players);
      return <MatchScoreboard radiant={radiant} dire={dire} radiantWin={d.radiantWin} mvpUserId={d.mvpUserId} showMmr={d.showMmr ?? true} />;
    }
    case "mmr":
      return <MmrPanel dotaMatchId={d.dotaMatchId} />;
    case "performance":
      return <PerformancePanel players={d.players} />;
    case "replay":
      return d.timeline ? <TimelinePanel mode="replay" showReplay3D={showReplay3D} /> : null;
    case "graphs":
      return <GraphsPanel timeline={d.timeline} />;
    case "builds":
      return <BuildsPanel players={d.players} />;
    case "combat":
      return <CombatPanel players={d.players} />;
    case "maps":
      return <MapsPanel players={d.players} wards={d.wards} minimap={d.minimap} />;
    case "presence":
      return <HeatmapPanel heatmaps={d.heatmaps} minimap={d.minimap} />;
    case "teamfights":
      return <TeamfightsPanel teamfights={d.teamfights} />;
    case "objectives":
      return <ObjectivesPanel objectives={d.objectives} />;
    case "draft":
      return <DraftPanel radiant={d.draft.radiant} dire={d.draft.dire} />;
    case "benchmarks":
      return <BenchmarksPanel players={d.players} />;
  }
}
