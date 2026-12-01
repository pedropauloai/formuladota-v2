"use client";

// Aba MMR (pedido do PPA de 03/07/2026): o MMR que cada jogador ganhou ou perdeu e de onde veio o cálculo (Elo e
// desempenho). Enquanto o replay não é analisado, o MMR fica pendente e a aba pergunta de novo sozinha, sem
// recarregar. A identidade completa de cada jogador fica à mostra (anti-anonimato).

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Panel } from "@/components/v2";
import { getMatchMmrState, type MmrState, type MmrPlayerBreakdown } from "@/app/partida/mmr-actions";
import { TeamHeading } from "@/components/match/shared";
import type { Team } from "@/components/match/team";
import { MmrBalance } from "./mmr-balance";
import { MmrPlayerCard } from "./mmr-player-card";

const POLL_MS = 7000;

/** Lê o estado do MMR e pergunta de novo a cada 7 s até o MMR ser aplicado. */
function useMmrState(dotaMatchId: string): MmrState | null {
  const [state, setState] = useState<MmrState | null>(null);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = async () => {
      const s = await getMatchMmrState(dotaMatchId).catch(() => null);
      if (!alive || !s) return;
      setState(s);
      if (s.applied && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    void tick();
    timer = setInterval(tick, POLL_MS);
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
  }, [dotaMatchId]);
  return state;
}

/** Quem venceu (os Iluminados?) pelos jogadores da plataforma. */
function radiantWonOf(players: MmrPlayerBreakdown[]): boolean | null {
  const r = players.find((p) => p.team === "radiant");
  if (r) return r.won;
  const d = players.find((p) => p.team === "dire");
  return d ? !d.won : null;
}

function Explainer() {
  const t = useTranslations("scoreboard");
  const strong = (c: ReactNode) => <strong className="text-text-display">{c}</strong>;
  const gold = (c: ReactNode) => <strong className="text-gold">{c}</strong>;
  const muted = (c: ReactNode) => <span className="text-text-body">{c}</span>;
  return (
    <Panel as="section" className="space-y-2 p-4 font-body text-sm leading-relaxed text-text-muted">
      <p>{t.rich("mmrIntro", { half: Math.round(20 / 2), strong, gold })}</p>
      <p className="text-[0.8rem] text-text-faded">{t.rich("mmrPerfExplain", { strong: (c) => <strong className="text-text-muted">{c}</strong>, gold, muted })}</p>
    </Panel>
  );
}

function TeamColumn({ team, players, pending, mvpUserId }: { team: Team; players: MmrPlayerBreakdown[]; pending: boolean; mvpUserId: string | null }) {
  if (players.length === 0) return null;
  return (
    <Panel as="section" className="h-full overflow-hidden">
      <TeamHeading team={team} />
      <ul className="flex flex-col gap-2 p-3">
        {players.map((p) => (
          <MmrPlayerCard key={p.userId} p={p} pending={pending} isMvp={p.userId === mvpUserId} />
        ))}
      </ul>
    </Panel>
  );
}

export function MmrPanel({ dotaMatchId }: { dotaMatchId: string }) {
  const t = useTranslations("scoreboard");
  const state = useMmrState(dotaMatchId);
  if (!state) {
    return (
      <Panel className="flex items-center justify-center gap-2 py-16 font-display text-sm text-text-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {t("mmrLoading")}
      </Panel>
    );
  }
  if (!state.found || state.players.length === 0) {
    return (
      <Panel className="py-16 text-center">
        <p className="font-body text-sm text-text-muted">{t("mmrNoLeaguePlayers")}</p>
      </Panel>
    );
  }
  // O MVP é o que o motor gravou (a maior nota): o mesmo do feed e do placar, nunca recalculado aqui.
  const pending = !state.applied;
  return (
    <div className="flex flex-col gap-4">
      <Explainer />
      {state.applied && state.radiantAvg != null && state.direAvg != null && <MmrBalance radiantAvg={state.radiantAvg} direAvg={state.direAvg} radiantWon={radiantWonOf(state.players)} />}
      {pending && (
        <Panel tone="live" className="flex items-center gap-3 p-4">
          <Loader2 className="size-5 shrink-0 animate-spin text-brand-primary" aria-hidden="true" />
          <div className="font-body text-sm">
            <p className="font-display font-bold uppercase tracking-wide text-text-display">{t("mmrCalculating")}</p>
            <p className="mt-0.5 text-text-muted">{t("mmrCalculatingBody")}</p>
          </div>
        </Panel>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <TeamColumn team="radiant" players={state.players.filter((p) => p.team === "radiant")} pending={pending} mvpUserId={state.mvpUserId} />
        <TeamColumn team="dire" players={state.players.filter((p) => p.team === "dire")} pending={pending} mvpUserId={state.mvpUserId} />
      </div>
    </div>
  );
}
