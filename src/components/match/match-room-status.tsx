"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, AlertTriangle, Clock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getMatchRouteId, getLobbyQueueStatus } from "@/app/queue/ready-check-actions";
import type { MatchRoomPhase } from "@/lib/queue/match-room-progress";

const POLL_MS = 4000;

export function MatchRoomStatus({ lobbyId, initialPhase, currentId, children }: {
  lobbyId: string;
  initialPhase: MatchRoomPhase;
  currentId?: string;
  children?: ReactNode;
}) {
  const t = useTranslations("scoreboard");
  const router = useRouter();
  const [phaseUpdate, setPhaseUpdate] = useState<MatchRoomPhase | null>(null);
  const [position, setPosition] = useState<number | null>(null);
  const phase = initialPhase === "unavailable" || initialPhase === "closed" ? initialPhase : phaseUpdate ?? initialPhase;
  const terminal = phase === "unavailable" || phase === "closed";

  useEffect(() => {
    if (terminal) {
      // Mesmo se o Realtime cair, o menu confere no servidor se a partida ainda está ativa.
      window.dispatchEvent(new CustomEvent("fd:match-room-ended", { detail: lobbyId }));
      return;
    }
    if (initialPhase === "in_progress") return;
    let alive = true;
    let previous = initialPhase;
    const poll = async () => {
      try {
        const result = await getMatchRouteId(lobbyId);
        if (!alive) return;
        setPhaseUpdate(result.phase);
        if (result.phase === "unavailable" || result.phase === "closed") return;
        if (result.routeId && result.routeId !== currentId) {
          router.replace(`/partida/${result.routeId}`);
          return;
        }
        // O worker pode gravar os IDs antes dos 10 entrarem. Até o lançamento ainda
        // pode haver falha ou cancelamento, inclusive na URL canônica.
        if (result.phase === "in_progress") {
          router.refresh();
          return;
        }
        // Ao mudar de fase, o servidor devolve a senha apenas se a sessão permitir.
        if (previous !== result.phase) {
          previous = result.phase;
          router.refresh();
        }
        // Server Actions no cliente são sequenciais. A posição é secundária à leitura da sala.
        const queue = result.phase === "waiting" ? await getLobbyQueueStatus(lobbyId) : null;
        if (!alive) return;
        setPosition(queue?.inQueue && queue.position > 1 ? queue.position : null);
      } catch {
        // Sem uma leitura confirmada, não deduzir que o bot pegou esta sala.
        if (!alive) return;
        setPosition(null);
      }
      if (alive) timer = setTimeout(poll, POLL_MS);
    };
    let timer = setTimeout(poll, POLL_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [lobbyId, initialPhase, currentId, terminal, router]);

  if (phase === "in_progress") return null;

  if (terminal) {
    return (
      <div role="alert" className="flex items-start gap-3 rounded-md border border-error/50 bg-error/10 px-4 py-3" data-match-room-phase={phase}>
        <AlertTriangle size={18} className="mt-0.5 shrink-0 text-error" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-display text-sm font-bold uppercase tracking-wide text-error">
            {t(phase === "unavailable" ? "roomStatusError" : "roomStatusClosed")}
          </p>
          <p className="mt-1 font-body text-sm text-text-muted">{t("roomStatusErrorHelp")}</p>
          <Link href="/liga" className="mt-2 inline-block font-body text-sm font-semibold text-text-display underline underline-offset-4">
            {t("roomStatusBack")}
          </Link>
        </div>
      </div>
    );
  }

  const registered = phase === "lobby_registered";
  const queued = !registered && position !== null;
  const Icon = queued ? Clock : Loader2;
  const banner = (
    <div role="status" className="flex items-center gap-3 rounded-md border border-gold/40 bg-gold/[0.06] px-4 py-3" data-match-room-phase={phase}>
      <Icon size={18} className={queued ? "shrink-0 text-gold" : "shrink-0 text-gold motion-safe:animate-spin"} aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-display text-sm font-bold uppercase tracking-wide text-gold">
          {t(registered ? "roomStatusCreating" : queued ? "roomStatusQueued" : "roomStatusWaiting")}
        </p>
        <p className="mt-0.5 font-body text-xs text-text-faded">
          {registered ? t("roomStatusCreatingBody") : queued ? t("roomStatusQueuedBody", { position }) : t("roomStatusWaitingBody")}
        </p>
      </div>
    </div>
  );
  return <>{banner}{registered && children}</>;
}
