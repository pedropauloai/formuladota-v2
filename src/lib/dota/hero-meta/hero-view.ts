// O herói na lista da faixa: cada função (partidas, parte das partidas dele, vitória ajustada, escolha e nota) e a
// tendência por faixa. Usa a mesma conta do /meta (buildMetaView) no período do patch, ou nos últimos 7 dias
// quando o patch ainda não tem dia inteiro. Vitória e letra só com amostra. Lógica pura.

import type { MetaLetter } from "../meta/scoring";
import type { MetaSummary } from "../meta/summary";
import { buildMetaView, SINGLE_ROLES, type HeroInfo, type MetaHeroRow, type MetaRole, type PeriodInfo } from "../meta/view";
import type { PeriodKind } from "../meta/windows";
import { FAIXAS, type Faixa } from "./faixas";
import { MIN_POSITION_SHARE } from "./plan";
import { MIN_WIN_SAMPLE } from "./sample";

export interface HeroPositionStat {
  position: number;
  matches: number;
  /** Parte das partidas do herói na faixa que foram nesta função. */
  share: number;
  adjustedWinRate: number | null;
  pick: number;
  score: number | null;
  letter: MetaLetter | null;
  /** Abre a ficha: 100 partidas ou mais no período. */
  open: boolean;
  /** Função de verdade do herói (10% ou mais das partidas dele). */
  main: boolean;
}

export interface HeroTrendRow {
  faixa: Faixa;
  matches: number;
  adjustedWinRate: number | null;
  pick: number;
  letter: MetaLetter | null;
  score: number | null;
  trend: Array<number | null>;
  period: PeriodInfo;
}

export function periodOf(summary: MetaSummary): PeriodKind {
  return summary.periods.some((p) => p.kind === "patch") ? "patch" : "recent";
}

function heroRow(summary: MetaSummary, heroes: Map<number, HeroInfo>, heroId: number, role: MetaRole): { row: MetaHeroRow | null; period: PeriodInfo | null } {
  const view = buildMetaView({ summary, heroes, period: periodOf(summary), role, minMatches: MIN_WIN_SAMPLE });
  return { row: view?.rows.find((r) => r.id === heroId) ?? null, period: view?.period ?? null };
}

export function heroPositions(summary: MetaSummary, heroes: Map<number, HeroInfo>, heroId: number): HeroPositionStat[] {
  const rows = SINGLE_ROLES.map((role) => heroRow(summary, heroes, heroId, role).row);
  const total = rows.reduce((s, r) => s + (r?.matches ?? 0), 0);
  return SINGLE_ROLES.map((role, i) => {
    const r = rows[i] ?? null;
    const matches = r?.matches ?? 0;
    const enough = matches >= MIN_WIN_SAMPLE;
    return {
      position: Number(role),
      matches,
      share: total > 0 ? matches / total : 0,
      adjustedWinRate: r && enough ? r.adjustedWinRate : null,
      pick: r?.pick ?? 0,
      score: r && enough ? r.score : null,
      letter: r && enough ? r.letter : null,
      open: enough,
      main: total > 0 && matches / total >= MIN_POSITION_SHARE,
    };
  });
}

/** A função mais jogada pelo herói na faixa, ou null quando ele não jogou. */
export function defaultPosition(stats: HeroPositionStat[]): number | null {
  const best = [...stats].sort((a, b) => b.matches - a.matches)[0];
  return best && best.matches > 0 ? best.position : null;
}

/** O herói na função em cada faixa que tem resumo, na ordem das faixas. */
export function heroTrend(summaries: Map<Faixa, MetaSummary>, heroes: Map<number, HeroInfo>, heroId: number, position: number): HeroTrendRow[] {
  return FAIXAS.flatMap((faixa): HeroTrendRow[] => {
    const summary = summaries.get(faixa);
    if (!summary) return [];
    const { row, period } = heroRow(summary, heroes, heroId, String(position) as MetaRole);
    if (!period) return [];
    const matches = row?.matches ?? 0;
    const enough = matches >= MIN_WIN_SAMPLE;
    return [
      {
        faixa,
        matches,
        adjustedWinRate: row && enough ? row.adjustedWinRate : null,
        pick: row?.pick ?? 0,
        letter: row && enough ? row.letter : null,
        score: row && enough ? row.score : null,
        trend: row?.trend ?? summary.series.days.map(() => null),
        period,
      },
    ];
  });
}
