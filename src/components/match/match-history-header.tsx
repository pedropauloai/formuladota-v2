// Cabeçalho do placar pós-jogo: os dois times flanqueando o placar de abates (estilo STRATZ) e a barra
// de metadados (rótulo, data, ID da partida e o link do OpenDota). Server Component; as partidas do
// site e as com a galera usam o mesmo.

import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Clock, ExternalLink } from "lucide-react";
import { CopyMatchId } from "@/components/match/copy-match-id";

export async function MatchHistoryHeader({
  radiantWin,
  radiantScore,
  direScore,
  durationMin,
  label,
  dateStr,
  dotaMatchId,
  actions,
}: {
  radiantWin: boolean | null;
  radiantScore: number;
  direScore: number;
  durationMin: number | null;
  label: string;
  dateStr: string | null;
  /** ID da Valve: copiar e abrir no OpenDota. null esconde os dois. */
  dotaMatchId: string | null;
  /** Ações depois do ID (ex.: o reprocessar do admin). */
  actions?: ReactNode;
}) {
  const t = await getTranslations("scoreboard");
  return (
    <header className="mb-6 overflow-hidden rounded-[var(--radius-lg)] border border-border-subtle bg-bg-elevated/40">
      {/* Banner: times flanqueando o placar central (estilo STRATZ). */}
      <div className="flex items-center justify-between gap-3 px-4 py-5 sm:gap-6 sm:px-8">
        {/* Iluminados (esquerda). */}
        <div className="flex-1 text-right">
          <p className="font-display text-xl font-bold uppercase tracking-wide text-[#00C466] sm:text-2xl">
            {t("teamRadiant")}
          </p>
          {radiantWin != null && (
            <p
              className={`font-display text-xs font-bold uppercase tracking-wide ${
                radiantWin ? "text-[#00C466]" : "text-text-faded"
              }`}
            >
              {radiantWin ? t("won") : t("lost")}
            </p>
          )}
        </div>

        {/* Placar + duração no centro. */}
        <div className="shrink-0 text-center">
          <div className="flex items-center gap-2 font-display text-4xl font-bold tabular-nums sm:text-5xl">
            <span className={radiantWin ? "text-[#00C466]" : "text-text-muted"}>{radiantScore}</span>
            <span className="text-text-faded">:</span>
            <span className={radiantWin === false ? "text-brand-primary" : "text-text-muted"}>{direScore}</span>
          </div>
          {durationMin != null && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-sm bg-bg-surface px-2 py-0.5 font-mono text-xs tabular-nums text-text-muted">
              <Clock className="size-3" />
              {durationMin}min
            </span>
          )}
        </div>

        {/* Temidos (direita). */}
        <div className="flex-1 text-left">
          <p className="font-display text-xl font-bold uppercase tracking-wide text-brand-primary sm:text-2xl">
            {t("teamDire")}
          </p>
          {radiantWin != null && (
            <p
              className={`font-display text-xs font-bold uppercase tracking-wide ${
                radiantWin === false ? "text-brand-primary" : "text-text-faded"
              }`}
            >
              {radiantWin === false ? t("won") : t("lost")}
            </p>
          )}
        </div>
      </div>

      {/* Barra de metadados. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border-subtle bg-bg-surface/40 px-4 py-2 font-display text-xs uppercase tracking-wide text-text-muted sm:px-8">
        <span>{label}</span>
        {dateStr && <span className="text-text-faded">{dateStr}</span>}
        {dotaMatchId && <CopyMatchId matchId={dotaMatchId} />}
        {actions}
        {dotaMatchId && (
          <a
            href={`https://www.opendota.com/matches/${dotaMatchId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1 normal-case text-text-muted transition-colors hover:text-text-display"
          >
            OpenDota
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
    </header>
  );
}
