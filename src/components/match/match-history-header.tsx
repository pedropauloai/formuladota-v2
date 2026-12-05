// Topo do placar pós-jogo: a linha do título (voltar, o nome da partida, a data, o ID e o OpenDota) e a faixa do
// placar, com os dois times nas pontas, o placar de abates no meio e o lado vencedor aceso na cor dele, como a
// tela de fim de partida do cliente. Serve às partidas do site e às com a galera.

import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Clock, ExternalLink, Play } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Panel, plate, textLink } from "@/components/v2";
import { CopyMatchId } from "@/components/match/copy-match-id";
import { ResultTag } from "@/components/match/shared";
import { TEAM_NAME_KEY, TEAM_TEXT, teamWon, type Team } from "@/components/match/team";

type T = Awaited<ReturnType<typeof getTranslations>>;

// O brilho sai do lado de quem venceu; sem resultado, nenhum lado acende.
const WINNER_GLOW: Record<Team, string> = {
  radiant: "bg-[radial-gradient(45%_140%_at_0%_50%,var(--color-play-primary-glow),transparent_75%)]",
  dire: "bg-[radial-gradient(45%_140%_at_100%_50%,var(--color-brand-primary-glow),transparent_75%)]",
};

function TeamSide({ team, radiantWin, t }: { team: Team; radiantWin: boolean | null; t: T }) {
  const won = teamWon(team, radiantWin);
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2", team === "dire" && "flex-row-reverse text-right")}>
      <p className={cn("truncate font-display-condensed text-[1.6rem] uppercase leading-none tracking-[0.04em] sm:text-[2.2rem] md:text-[2.6rem]", TEAM_TEXT[team])}>
        {t(TEAM_NAME_KEY[team])}
      </p>
      {won != null && <ResultTag won={won} />}
    </div>
  );
}

function Score({ radiantWin, radiantScore, direScore, durationMin, t }: { radiantWin: boolean | null; radiantScore: number; direScore: number; durationMin: number | null; t: T }) {
  const tone = (team: Team) => {
    const won = teamWon(team, radiantWin);
    return won == null ? "text-text-display" : won ? TEAM_TEXT[team] : "text-text-muted";
  };
  return (
    // No celular o placar sobe para a primeira linha e os times dividem a de baixo.
    <div className="order-first col-span-2 flex flex-col items-center gap-1.5 sm:order-none sm:col-span-1">
      <p className="flex items-center gap-3 font-display-condensed text-[3.4rem] leading-[0.85] tabular-nums md:text-[4.2rem]">
        <span className={tone("radiant")}>{radiantScore}</span>
        <span aria-hidden="true" className="text-[0.6em] text-text-faded">:</span>
        <span className={tone("dire")}>{direScore}</span>
      </p>
      {durationMin != null && (
        <p className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
          <Clock size={12} aria-hidden="true" />
          {t("durationMin", { min: durationMin })}
        </p>
      )}
    </div>
  );
}

/** O voltar em placa de metal e o nome da partida: o começo da linha do título (também na partida que espera o placar). */
export function PageTitle({ label, backHref, backLabel }: { label: string; backHref: string; backLabel: string }) {
  return (
    <>
      <Link href={backHref} aria-label={backLabel} title={backLabel} className={cn(plate({ kind: "ghost", small: true }), "size-9 min-h-9 px-0")}>
        <ArrowLeft size={16} aria-hidden="true" />
      </Link>
      <h1 className="font-display-condensed text-[2.4rem] uppercase leading-none text-text-display">{label}</h1>
    </>
  );
}

function MatchLinks({ dotaMatchId, actions, hasReplay, watchLabel }: { dotaMatchId: string | null; actions?: ReactNode; hasReplay?: boolean; watchLabel: string }) {
  return (
    <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2">
      {dotaMatchId && <CopyMatchId matchId={dotaMatchId} />}
      {dotaMatchId && hasReplay && (
        <Link href={`/partida/historico/${dotaMatchId}/replay`} className={cn(plate({ kind: "ghost", small: true }), "min-h-9 gap-1.5")}>
          <Play size={14} aria-hidden="true" /> {watchLabel}
        </Link>
      )}
      {actions}
      {dotaMatchId && (
        <a href={`https://www.opendota.com/matches/${dotaMatchId}`} target="_blank" rel="noopener noreferrer" className={cn(textLink, "gap-2")}>
          OpenDota
          <ExternalLink size={13} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

interface MatchHistoryHeaderProps {
  radiantWin: boolean | null;
  radiantScore: number;
  direScore: number;
  durationMin: number | null;
  /** O nome da partida (o título da página). */
  label: string;
  dateStr: string | null;
  /** ID da Valve: copiar e abrir no OpenDota. null esconde os dois. */
  dotaMatchId: string | null;
  /** Ações depois do ID (ex.: o reprocessar do admin). */
  actions?: ReactNode;
  /** Só mostra o "Assistir replay" quando a partida tem timeline. */
  hasReplay?: boolean;
  /** Para onde o voltar leva. */
  backHref: string;
}

export async function MatchHistoryHeader({ radiantWin, radiantScore, direScore, durationMin, label, dateStr, dotaMatchId, actions, backHref, hasReplay }: MatchHistoryHeaderProps) {
  const t = await getTranslations("scoreboard");
  const winner: Team | null = radiantWin == null ? null : radiantWin ? "radiant" : "dire";
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <PageTitle label={label} backHref={backHref} backLabel={t("histBack")} />
        {dateStr && <span className={plate({ kind: "tag" })}>{dateStr}</span>}
        <MatchLinks dotaMatchId={dotaMatchId} actions={actions} hasReplay={hasReplay} watchLabel={t("watchReplay")} />
      </div>
      <Panel className="relative overflow-hidden px-5 py-3 md:px-8">
        {winner && <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 z-[var(--z-atmosphere)]", WINNER_GLOW[winner])} />}
        <div className="grid grid-cols-2 items-center gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-x-8">
          <TeamSide team="radiant" radiantWin={radiantWin} t={t} />
          <Score radiantWin={radiantWin} radiantScore={radiantScore} direScore={direScore} durationMin={durationMin} t={t} />
          <TeamSide team="dire" radiantWin={radiantWin} t={t} />
        </div>
      </Panel>
    </header>
  );
}
