"use client";

// A reprodução do STRATZ (heróis no mapa, nível e chance de vitória), buscada quando a aba Gráficos abre: o painel
// só monta com a aba aberta. Sem a reprodução ou com falha, a aba segue com o que veio do servidor.
// Sem reprodução do STRATZ guardada, a partida com 3D liberado usa o .detl do 3D (as mesmas posições do
// visualizador 3D) para os heróis andarem no mapa 2D — sem ele, o mapa fica só com os marcadores.

import { useEffect, useMemo, useState } from "react";
import { REPLAY_ASSETS, replay3DEnabled } from "@/lib/dota/replay-3d/config";
import type { MatchSummary } from "@/lib/dota/replay-3d/upstream/types";
import { parseReplayView, type ReplayView } from "@/lib/dota/timeline/replay";
import type { TimelineData, TimelinePlayer } from "@/lib/dota/timeline/types";
import { replayData } from "@/lib/dota/timeline/with-replay";

function useReplayView(url: string | null): ReplayView | null {
  const [view, setView] = useState<ReplayView | null>(null);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (res.ok) setView(parseReplayView(await res.json()));
      } catch {
        // Fora do ar ou aba fechada no meio: o mapa fica sem os heróis.
      }
    };
    void load();
    return () => controller.abort();
  }, [url]);
  return view;
}

/** O .detl do 3D como reprodução, quando não há a do STRATZ guardada. */
function useDetlReplayView(matchId: string, players: TimelinePlayer[], enabled: boolean): ReplayView | null {
  const [view, setView] = useState<ReplayView | null>(null);
  useEffect(() => {
    if (!enabled || !replay3DEnabled(matchId)) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        // Só o decodificador do .detl (sem WebGL, sem packs de replay): o 3D continua lazy no viewer.
        const [{ loadMatch }, { detlToReplayView }] = await Promise.all([
          import("@/lib/dota/replay-3d/upstream/load"),
          import("@/lib/dota/timeline/replay-detl"),
        ]);
        const match = await loadMatch(
          { match_id: matchId, core: `${REPLAY_ASSETS}/timelines/${matchId}.core.detl` } as MatchSummary,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setView(detlToReplayView(match.frames, players.map((p) => p.heroId)));
      } catch {
        // Sem .detl (partida sem 3D ou arquivo fora): o mapa fica sem os heróis.
      }
    };
    void load();
    return () => controller.abort();
  }, [matchId, players, enabled]);
  return view;
}

/** A linha do tempo com a reprodução junto, quando ela chega. */
export function useTimelineWithReplay(data: TimelineData, url: string | null, detlFallback = true): TimelineData {
  const stratzView = useReplayView(url);
  const detlView = useDetlReplayView(data.matchId, data.players, detlFallback && url === null);
  const view = stratzView ?? detlView;
  return useMemo(() => {
    if (!view) return data;
    // A fonte decide o crédito: o STRATZ pede o dele junto do dado dele; o .detl não.
    const source = view === stratzView ? "stratz" : "detl";
    return { ...data, replay: { ...replayData(data, view), source } };
  }, [data, view, stratzView]);
}
