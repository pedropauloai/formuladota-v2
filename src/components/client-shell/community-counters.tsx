"use client";

// Indicador sutil da comunidade no topbar (ao lado da Conduta): online + banidos
// EMPILHADOS num só componente. O bloco INTEIRO é clicável → /mural (accountability).
// Sem a liga (flag fila_competitiva desligada) o Mural sai do site: fica só o online, sem link.
// Recebe os valores iniciais do SSR (shell) e faz polling leve (45s). Também pinga o
// próprio heartbeat de last_seen_at (60s) — como o topbar está SEMPRE montado, garante
// que todo logado conta como online mesmo com o painel de amigos fechado.

import { useEffect, useState } from "react";
import { Ban } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { getCommunityCounters, type CommunityCounters } from "@/actions/community";
import { updateLastSeen } from "@/actions/profile";
import { getOnlinePlayers } from "@/actions/topbar-hovers";
import { PlayersHover } from "@/components/topbar/players-hover";

const POLL_MS = 45_000;
const HEARTBEAT_MS = 60_000;

export function CommunityCountersBar({
  initial,
  isLoggedIn,
  showMural,
}: {
  initial: CommunityCounters;
  isLoggedIn: boolean;
  /** Flag fila_competitiva (a liga): com ela desligada, sem banidos e sem link para o Mural. */
  showMural: boolean;
}) {
  const t = useTranslations("topbar");
  const [counters, setCounters] = useState<CommunityCounters>(initial);

  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      // Aba oculta não paga poll — refetch imediato ao voltar (onWake abaixo).
      if (document.visibilityState === "hidden") return;
      try {
        const c = await getCommunityCounters();
        if (alive) setCounters(c);
      } catch {
        /* best-effort */
      }
    };
    const pollId = setInterval(refresh, POLL_MS);
    // Ao voltar pra aba, atualiza na hora (mesmo padrão onWake do play-menu).
    const onWake = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onWake);

    // Heartbeat próprio (garante last_seen_at fresco → o próprio user conta como
    // online). ÚNICA fonte de heartbeat do app (o de presence.ts foi removido —
    // era escrita duplicada em profiles a cada 60s).
    let beatId: ReturnType<typeof setInterval> | null = null;
    if (isLoggedIn) {
      const beat = () => void updateLastSeen().catch(() => {});
      beat();
      beatId = setInterval(beat, HEARTBEAT_MS);
    }
    return () => {
      alive = false;
      clearInterval(pollId);
      document.removeEventListener("visibilitychange", onWake);
      if (beatId) clearInterval(beatId);
    };
  }, [isLoggedIn]);

  const online = (
    <span className="flex items-center gap-1.5">
      <span className="relative flex size-2.5 items-center justify-center" aria-hidden="true">
        <span className="absolute inline-flex size-1.5 motion-safe:animate-ping rounded-full bg-success opacity-75" />
        <span className="relative inline-flex size-1.5 rounded-full bg-success" />
      </span>
      <span className="font-display text-[0.7rem] font-semibold uppercase tracking-wide tabular-nums">
        {t("onlineCount", { count: counters.online })}
      </span>
    </span>
  );
  // text-muted a 75%: o text-faded ficava abaixo de 4,5:1 sobre a barra (texto de 11px).
  const cls = "hidden md:flex flex-col justify-center shrink-0 gap-1.5 whitespace-nowrap rounded-sm px-2 py-1 leading-none text-text-muted/75 transition-colors hover:bg-white/5 hover:text-text-muted";

  if (!showMural) {
    return (
      <PlayersHover load={getOnlinePlayers} title={t("onlineTitle")} emptyText={t("onlineEmpty")}>
        <span data-topbar-community="" className={cls} aria-label={t("onlineAria", { online: counters.online })}>
          {online}
        </span>
      </PlayersHover>
    );
  }

  return (
    <PlayersHover load={getOnlinePlayers} title={t("onlineTitle")} emptyText={t("onlineEmpty")}>
    <Link
      href="/mural"
      data-topbar-community=""
      aria-label={t("communityStatsAria", {
        online: counters.online,
        banned: counters.banned,
      })}
      className={cls}
    >
      {/* Online — ponto verde pulsante + total */}
      {online}
      {/* Banidos — ícone + total (clique no bloco leva pro Mural) */}
      <span className="flex items-center gap-1.5">
        <Ban size={10} className="text-error/70" aria-hidden="true" />
        <span className="font-display text-[0.7rem] font-semibold uppercase tracking-wide tabular-nums">
          {t("bannedCount", { count: counters.banned })}
        </span>
      </span>
    </Link>
    </PlayersHover>
  );
}
