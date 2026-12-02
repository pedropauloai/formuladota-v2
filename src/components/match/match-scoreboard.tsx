// Placar da visão geral, como o pós-jogo do cliente do Dota: uma tabela só, com as colunas uma vez em cima e
// os dois times embaixo, cada um com a faixa da cor dele, o resultado e a linha de totais. Recebe os jogadores
// já resolvidos (identidade, herói e itens); sem estado.

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/v2";
import type { PlayerRole } from "@/lib/mmr";
import { DICA_TEXTO, EMPTY, NUM, ROW, TH, TeamRow, fmtK } from "@/components/match/shared";
import { dicaEstatistica } from "@/lib/dota/dicas/alvo";
import type { IdEstatistica } from "@/lib/dota/dicas/estatisticas";
import { ItemRow, KdaCell, MmrCell, NetWorthCell, PlayerCell } from "@/components/match/scoreboard-cells";
import { teamWon, type Team } from "@/components/match/team";

export { RoleIcon } from "@/components/match/role-icon";

export interface ScoreboardPlayer {
  userId: string | null;
  name: string;
  avatar: string | null;
  profileHref: string | null;
  /** Id do herói na Valve: a dica de mouse do retrato. */
  heroId: number;
  heroName: string;
  heroPortrait: string | null;
  /** Nível DO HERÓI na partida (in-game). */
  level: number;
  /** Nível DA CONTA no site (o número no anel de XP). null = sem conta no site. */
  accountLevel: number | null;
  /** Progresso 0..1 do nível da conta: preenche o anel de XP. */
  accountXpPct: number;
  /** MMR da temporada no site (identidade). null = sem MMR ainda. */
  mmr: number | null;
  /** Colocação 1-based na temporada: a medalha de leaderboard (#N) igual à do /ranking. */
  position: number | null;
  /** Função pelo patrimônio (core ou suporte): o perfil de avaliação do desempenho. */
  role: PlayerRole;
  /** Posição 1-5 no time: o ícone da posição. */
  positionSlot: number;
  kills: number;
  deaths: number;
  assists: number;
  lastHits: number;
  denies: number;
  gpm: number;
  xpm: number;
  netWorth: number;
  heroDamage: number;
  towerDamage: number;
  heroHealing: number;
  /** Participação em lutas (0..1): a coluna "Lutas %". */
  teamfightPct: number | null;
  /** MMR que a partida deu ou tirou. null = não valia MMR (pré-temporada, jogador de fora). */
  mmrChange: number | null;
  /** Os 6 lugares do inventário (ids; 0 = vazio). */
  inventory: number[];
  /** Item neutro (id; null = nenhum). */
  neutral: number | null;
}

type ColumnId = "kda" | "mmr" | "fights" | "lhdn" | "gpm" | "xpm" | "nw" | "dmg" | "towers" | "heal" | "items";

// Larguras fixas: a coluna do jogador fica com o resto e os números não se espalham pela tela.
const COLUMNS: { id: ColumnId; labelKey: string; width: string; dica?: IdEstatistica }[] = [
  { id: "kda", labelKey: "colKda", width: "w-24", dica: "kda" },
  { id: "mmr", labelKey: "colMmr", width: "w-12", dica: "mmrChange" },
  { id: "fights", labelKey: "colFights", width: "w-16", dica: "teamfight" },
  { id: "lhdn", labelKey: "colLhDn", width: "w-18", dica: "lastHitsDenies" },
  { id: "gpm", labelKey: "colGpm", width: "w-14", dica: "gpm" },
  { id: "xpm", labelKey: "colXpm", width: "w-14", dica: "xpm" },
  { id: "nw", labelKey: "colNetWorth", width: "w-18", dica: "netWorth" },
  { id: "dmg", labelKey: "colDamage", width: "w-15", dica: "heroDamage" },
  { id: "towers", labelKey: "colTowers", width: "w-15", dica: "towerDamage" },
  { id: "heal", labelKey: "colHealing", width: "w-15", dica: "heroHealing" },
  { id: "items", labelKey: "colItems", width: "w-58" },
];

function PlayerRow({ p, maxNw, showMmr, isMvp }: { p: ScoreboardPlayer; maxNw: number; showMmr: boolean; isMvp: boolean }) {
  const t = useTranslations("scoreboard");
  return (
    <tr className={ROW}>
      <td className="py-1 pl-3 pr-2">
        <PlayerCell p={p} isMvp={isMvp} posLabel={t(`pos${Math.min(5, Math.max(1, p.positionSlot))}`)} />
      </td>
      <KdaCell k={p.kills} d={p.deaths} a={p.assists} />
      {showMmr && <MmrCell value={p.mmrChange} />}
      <td className={cn(NUM, "text-text-muted")}>{p.teamfightPct != null ? `${Math.round(p.teamfightPct * 100)}%` : EMPTY}</td>
      <td className={cn(NUM, "text-text-body")}>
        {p.lastHits}
        <span className="text-text-faded"> / </span>
        {p.denies}
      </td>
      <td className={cn(NUM, "text-gold")}>{p.gpm}</td>
      <td className={cn(NUM, "text-text-body")}>{p.xpm}</td>
      <NetWorthCell value={p.netWorth} max={maxNw} />
      <td className={cn(NUM, "text-text-body")}>{fmtK(p.heroDamage)}</td>
      <td className={cn(NUM, "text-text-body")}>{fmtK(p.towerDamage)}</td>
      <td className={cn(NUM, "text-text-body")}>{fmtK(p.heroHealing)}</td>
      <td className="py-1 pl-3 pr-3">
        <ItemRow inventory={p.inventory} neutral={p.neutral} />
      </td>
    </tr>
  );
}

function TotalsRow({ players, showMmr }: { players: ScoreboardPlayer[]; showMmr: boolean }) {
  const t = useTranslations("scoreboard");
  const sum = (pick: (p: ScoreboardPlayer) => number) => players.reduce((acc, p) => acc + pick(p), 0);
  return (
    <tr className="bg-bg-deep/40">
      <th scope="row" className={cn(TH, "pl-3 text-left")}>{t("totals")}</th>
      <td className={cn(NUM, "font-semibold text-text-display")}>
        {sum((p) => p.kills)} / {sum((p) => p.deaths)} / {sum((p) => p.assists)}
      </td>
      {showMmr && <td />}
      <td />
      <td className={cn(NUM, "text-text-body")}>{sum((p) => p.lastHits)}</td>
      <td className={cn(NUM, "text-gold")}>{sum((p) => p.gpm)}</td>
      <td />
      <td className={cn(NUM, "text-gold")}>{fmtK(sum((p) => p.netWorth))}</td>
      <td className={cn(NUM, "text-text-body")}>{fmtK(sum((p) => p.heroDamage))}</td>
      <td />
      <td className={cn(NUM, "text-text-body")}>{fmtK(sum((p) => p.heroHealing))}</td>
      <td />
    </tr>
  );
}

interface TeamBodyProps {
  team: Team;
  players: ScoreboardPlayer[];
  won: boolean | null;
  colSpan: number;
  mvpUserId: string | null;
  showMmr: boolean;
}

function TeamBody({ team, players, won, colSpan, mvpUserId, showMmr }: TeamBodyProps) {
  const maxNw = Math.max(1, ...players.map((p) => p.netWorth));
  return (
    <tbody className="divide-y divide-border-subtle/40 border-t border-border-subtle/60">
      <TeamRow team={team} colSpan={colSpan} won={won} />
      {players.map((p, i) => (
        <PlayerRow key={p.userId ?? `${team}-${i}`} p={p} maxNw={maxNw} showMmr={showMmr} isMvp={p.userId != null && p.userId === mvpUserId} />
      ))}
      <TotalsRow players={players} showMmr={showMmr} />
    </tbody>
  );
}

export function MatchScoreboard({
  radiant,
  dire,
  radiantWin,
  mvpUserId = null,
  showMmr = true,
}: {
  radiant: ScoreboardPlayer[];
  dire: ScoreboardPlayer[];
  radiantWin: boolean | null;
  mvpUserId?: string | null;
  /** A coluna do MMR da partida (a partida com a galera não tem). */
  showMmr?: boolean;
}) {
  const t = useTranslations("scoreboard");
  const columns = showMmr ? COLUMNS : COLUMNS.filter((c) => c.id !== "mmr");
  const body = { colSpan: columns.length + 1, mvpUserId, showMmr };
  return (
    <Panel className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1200px] table-fixed border-collapse">
          <colgroup>
            <col />
            {columns.map((c) => <col key={c.id} className={c.width} />)}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={cn(TH, "pl-3 text-left")}>{t("colPlayer")}</th>
              {columns.map((c) => (
                <th key={c.id} scope="col" className={cn(TH, c.id === "items" ? "pl-3 text-left" : "text-right")}>
                  {c.dica ? <span {...dicaEstatistica(c.dica)} className={DICA_TEXTO}>{t(c.labelKey)}</span> : t(c.labelKey)}
                </th>
              ))}
            </tr>
          </thead>
          <TeamBody team="radiant" players={radiant} won={teamWon("radiant", radiantWin)} {...body} />
          <TeamBody team="dire" players={dire} won={teamWon("dire", radiantWin)} {...body} />
        </table>
      </div>
    </Panel>
  );
}
