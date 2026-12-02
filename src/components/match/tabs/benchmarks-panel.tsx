// Aba Benchmarks: o percentil de cada jogador (GPM, XPM, last hits, dano...) contra a base de partidas do
// OpenDota. A barra enche pelo percentil e muda de cor pela faixa; o valor e o percentil ficam nas colunas.

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/v2";
import { dicaEstatistica } from "@/lib/dota/dicas/alvo";
import type { PlayerFull, BenchRow } from "@/lib/dota/match-stats";
import { DICA_TEXTO, PlayerLabel, TeamHeading, fmtK, splitTeams } from "@/components/match/shared";
import { TEAMS } from "@/components/match/team";

// A faixa do percentil: verde no alto, ouro no meio, vermelho embaixo.
function barColor(pct: number): string {
  if (pct >= 0.7) return "bg-play-primary";
  if (pct >= 0.4) return "bg-gold";
  return "bg-brand-primary";
}

const ROW_GRID = "grid grid-cols-[6.75rem_minmax(0,1fr)_3.25rem_4.5rem] items-center gap-2";

function BenchBar({ row }: { row: BenchRow }) {
  const width = `${Math.max(2, Math.min(100, Math.round(row.pct * 100)))}%`;
  return (
    <li className={ROW_GRID}>
      <span className="truncate font-display text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-text-muted">
        <span {...dicaEstatistica(row.dica)} className={DICA_TEXTO}>{row.label}</span>
      </span>
      <span className="relative h-2 overflow-hidden rounded-sm bg-bg-deep">
        <span className={cn("absolute inset-y-0 left-0", barColor(row.pct))} style={{ width }} />
      </span>
      <span className="text-right font-body text-xs tabular-nums text-text-muted">{fmtK(row.raw)}</span>
      <span className="text-right font-body text-sm font-semibold tabular-nums text-text-display">{Math.round(row.pct * 100)}</span>
    </li>
  );
}

function PlayerBench({ p }: { p: PlayerFull }) {
  return (
    <li className="rounded-sm border border-border-subtle/70 bg-bg-deep/40 p-3">
      <div className="mb-2 border-b border-border-subtle/60 pb-2">
        <PlayerLabel p={p} />
      </div>
      <ul className="space-y-1.5">
        {p.benchmarks.map((row) => (
          <BenchBar key={row.label} row={row} />
        ))}
      </ul>
    </li>
  );
}

export function BenchmarksPanel({ players }: { players: PlayerFull[] }) {
  const t = useTranslations("scoreboard");
  const teams = splitTeams(players);
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {TEAMS.map((team) => (
        <Panel key={team} as="section" className="h-full overflow-hidden">
          <TeamHeading team={team} />
          {/* Os nomes das duas colunas de número, na mesma grade das barras (13 px = a borda e o recuo do cartão). */}
          <p aria-hidden="true" className={cn(ROW_GRID, "px-[calc(0.75rem+13px)] pt-2 font-display text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-text-faded")}>
            <span />
            <span />
            <span className="text-right">{t("benchValue")}</span>
            <span className="text-right">
              <span {...dicaEstatistica("percentile", { focavel: false })} className={DICA_TEXTO}>{t("benchPercentile")}</span>
            </span>
          </p>
          <ul className="flex flex-col gap-2 p-3 pt-1">
            {teams[team].map((p) => (
              <PlayerBench key={p.slot} p={p} />
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  );
}
