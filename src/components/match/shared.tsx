// Peças comuns das abas do placar, sem estado (servem no servidor e no navegador): os formatos de número, o
// rótulo do jogador, a faixa de cada time e a tabela do cliente do Dota, com o cabeçalho das colunas uma vez
// só e os dois times embaixo, cada um com a sua faixa. Numa tabela só, as colunas dos dois times se alinham.

import Image from "next/image";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Trophy } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { dicaEstatistica, dicaHeroi } from "@/lib/dota/dicas/alvo";
import type { IdEstatistica } from "@/lib/dota/dicas/estatisticas";
import { Panel, plate } from "@/components/v2";
import type { PlayerFull } from "@/lib/dota/match-stats";
import { RoleIcon } from "@/components/match/role-icon";
import { UserAvatar } from "@/components/ui/avatar";
import { UserHoverCard } from "@/components/profile/user-hover-card";
import { TEAMS, TEAM_FILL, TEAM_NAME_KEY, TEAM_STRIP, TEAM_TEXT, type Team } from "@/components/match/team";

/** Célula sem valor. */
export const EMPTY = "-";

export function fmtK(n: number): string {
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

export function fmtPct(n: number | null): string {
  if (n == null) return EMPTY;
  return `${Math.round(n * 100)}%`;
}

export function mmss(totalSeconds: number): string {
  const neg = totalSeconds < 0;
  const s = Math.abs(Math.round(totalSeconds));
  return `${neg ? "-" : ""}${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Rótulo com dica de mouse: o sublinhado pontilhado avisa que há mais a ler. */
export const DICA_TEXTO = "cursor-help rounded-sm underline decoration-dotted decoration-text-faded/60 underline-offset-[3px]";

/** Cabeçalho de coluna: caixa-alta pequena e apagada, como a lista do /partidas. */
export const TH = "whitespace-nowrap px-2 py-2 font-display text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-text-faded";

/** Número de tabela: algarismos de largura igual, alinhados à direita. */
export const NUM = "px-2 py-1.5 text-right font-body text-sm tabular-nums";

/** Linha de jogador: acende de leve no mouse, como as linhas do cliente. */
export const ROW = "transition-colors duration-(--motion-duration-micro) hover:bg-bg-elevated/60";

/** Título de painel dentro de uma aba. */
export const PANEL_TITLE = "font-display-condensed text-[1.6rem] uppercase leading-none text-text-display";

export function splitTeams(players: PlayerFull[]): Record<Team, PlayerFull[]> {
  return {
    radiant: players.filter((p) => p.team === "radiant"),
    dire: players.filter((p) => p.team === "dire"),
  };
}

/** Rótulo compacto do jogador: o ícone do herói (com a dica dele), a posição, a foto e o nome (abre o perfil). */
export function PlayerLabel({ p }: { p: PlayerFull }) {
  const t = useTranslations("scoreboard");
  const heroi = p.heroIcon ? (
    <span {...dicaHeroi(p.heroId)} className="shrink-0 rounded-sm">
      <Image src={p.heroIcon} alt={p.heroName} width={24} height={24} unoptimized className="size-6 rounded-sm object-cover" />
    </span>
  ) : (
    <span className="size-6 shrink-0 rounded-sm bg-bg-elevated" aria-hidden="true" />
  );
  const inner = (
    <span className="flex min-w-0 items-center gap-2">
      <RoleIcon slot={p.positionSlot} size={15} label={t(`pos${Math.min(5, Math.max(1, p.positionSlot))}`)} />
      <UserAvatar src={p.avatar ?? undefined} alt="" fallback={p.name.slice(0, 2).toUpperCase()} size="xs" />
      <span className="min-w-0 truncate font-body text-sm font-medium text-text-display">{p.name}</span>
    </span>
  );
  const link = "flex min-w-0 rounded-sm transition-opacity duration-(--motion-duration-micro) hover:opacity-80";
  // O herói fica fora do link do perfil: o mouse nele mostra o herói, não o cartão do jogador.
  const jogador = p.userId ? <UserHoverCard userId={p.userId} className={link}>{inner}</UserHoverCard> : p.profileHref ? <Link href={p.profileHref} className={link}>{inner}</Link> : inner;
  return (
    <span className="flex min-w-0 items-center gap-2">
      {heroi}
      {jogador}
    </span>
  );
}

/** Vitória em ouro com o troféu, derrota em metal: as etiquetas inclinadas do kit. */
export function ResultTag({ won }: { won: boolean }) {
  const t = useTranslations("scoreboard");
  return (
    <span className={cn(plate({ kind: "tag", tone: won ? "gold" : "neutral" }), "gap-1.5")}>
      {won && <Trophy size={11} aria-hidden="true" />}
      {won ? t("won") : t("lost")}
    </span>
  );
}

function TeamName({ team }: { team: Team }) {
  const t = useTranslations("scoreboard");
  return (
    <span className={cn("font-display-condensed text-[1.35rem] uppercase leading-none tracking-[0.06em]", TEAM_TEXT[team])}>
      {t(TEAM_NAME_KEY[team])}
    </span>
  );
}

/** A faixa do time numa tabela: a primeira linha do grupo de cada time. */
export function TeamRow({ team, colSpan, won = null }: { team: Team; colSpan: number; won?: boolean | null }) {
  return (
    <tr>
      <th scope="rowgroup" colSpan={colSpan} className={cn("relative px-3 py-1.5 text-left", TEAM_STRIP[team])}>
        <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-[3px]", TEAM_FILL[team])} />
        <span className="flex items-center gap-3">
          <TeamName team={team} />
          {won != null && <ResultTag won={won} />}
        </span>
      </th>
    </tr>
  );
}

/** A mesma faixa fora de tabela: o topo da coluna de cada time. */
export function TeamHeading({ team, children }: { team: Team; children?: ReactNode }) {
  return (
    <div className={cn("relative flex items-center gap-3 px-3 py-2", TEAM_STRIP[team])}>
      <span aria-hidden="true" className={cn("absolute inset-y-0 left-0 w-[3px]", TEAM_FILL[team])} />
      <h3>
        <TeamName team={team} />
      </h3>
      {children}
    </div>
  );
}

export interface StatColumn {
  /** Chave do texto no grupo "scoreboard" (ex.: "colPerfTeamfight"). */
  labelKey: string;
  /** A dica de mouse do cabeçalho: o nome do jogo e o que a estatística mede. */
  dica?: IdEstatistica;
  render: (p: PlayerFull) => ReactNode;
  accent?: string;
  /** Coluna de texto (a rota): à esquerda e com a largura própria, em vez do número à direita. */
  text?: string;
}

/** A tabela do cliente: jogador na primeira coluna, números à direita, os dois times num bloco só. */
export function StatTable({ players, columns, numCol = "w-24", className }: { players: PlayerFull[]; columns: StatColumn[]; numCol?: string; className?: string }) {
  const t = useTranslations("scoreboard");
  const teams = splitTeams(players);
  return (
    <Panel className="overflow-hidden" wrapperClassName={className}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] table-fixed border-collapse">
          <colgroup>
            <col />
            {columns.map((c) => <col key={c.labelKey} className={c.text ?? numCol} />)}
          </colgroup>
          <thead>
            <tr className="border-b border-border-subtle/60">
              <th scope="col" className={cn(TH, "pl-3 text-left align-bottom")}>{t("colPlayer")}</th>
              {/* Coluna estreita quebra o rótulo em duas linhas em vez de invadir a vizinha. */}
              {columns.map((c) => (
                <th key={c.labelKey} scope="col" className={cn(TH, "whitespace-normal align-bottom leading-tight", c.text ? "pl-4 text-left" : "text-right")}>
                  {c.dica ? <span {...dicaEstatistica(c.dica)} className={DICA_TEXTO}>{t(c.labelKey)}</span> : t(c.labelKey)}
                </th>
              ))}
            </tr>
          </thead>
          {TEAMS.map((team) => (
            <tbody key={team} className="divide-y divide-border-subtle/40 border-t border-border-subtle/60">
              <TeamRow team={team} colSpan={columns.length + 1} />
              {teams[team].map((p) => (
                <tr key={p.slot} className={ROW}>
                  <td className="py-1.5 pl-3 pr-2"><PlayerLabel p={p} /></td>
                  {columns.map((c) => (
                    <td key={c.labelKey} className={cn(NUM, c.text && "truncate pl-4 text-left", c.accent ?? "text-text-body")}>
                      {c.render(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </Panel>
  );
}
