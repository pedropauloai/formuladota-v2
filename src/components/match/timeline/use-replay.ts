"use client";

// O relatório e o replay compartilham a linha do tempo. undefined indica uma
// solicitação em curso; null, uma fonte já consultada sem reprodução válida.
import { useEffect, useMemo, useState } from "react";
import { REPLAY_ASSETS, replay3DEnabled } from "@/lib/dota/replay-3d/config";
import type { MatchSummary } from "@/lib/dota/replay-3d/upstream/types";
import { parseReplayView, type ReplayView } from "@/lib/dota/timeline/replay";
import type { TimelineData, TimelinePlayer } from "@/lib/dota/timeline/types";
import { replayData, withReplaySources } from "@/lib/dota/timeline/with-replay";

type Result = { key: string; view: ReplayView | null };

function useReplayView(url: string | null) {
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    let active = true;
    const load = async () => {
      let view: ReplayView | null = null;
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (res.ok) view = parseReplayView(await res.json());
      } catch {
        // Um erro ou timeout também libera a segunda fonte, se autorizada.
      } finally {
        clearTimeout(timer);
        if (active) setResult({ key: url, view });
      }
    };
    void load();
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [url]);
  return !url ? null : result?.key === url ? result.view : undefined;
}

function useDetlReplayView(matchId: string, players: TimelinePlayer[], enabled: boolean) {
  const [result, setResult] = useState<Result | null>(null);
  const key = enabled && replay3DEnabled(matchId) ? matchId + ":" + players.map(p => p.heroId).join(",") : null;
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 20_000);
    const load = async () => {
      let view: ReplayView | null = null;
      try {
        // Só o decodificador: nem o WebGL nem os modelos são necessários no 2D.
        const [{ loadMatch }, { detlToReplayView, sameDetlRoster }] = await Promise.all([
          import("@/lib/dota/replay-3d/upstream/load"),
          import("@/lib/dota/timeline/replay-detl"),
        ]);
        if (!active || controller.signal.aborted) return;
        const match = await loadMatch(
          { match_id: matchId, core: REPLAY_ASSETS + "/timelines/" + matchId + ".core.detl" } as MatchSummary,
          controller.signal,
        );
        if (match.meta.match_id !== matchId || !sameDetlRoster(match.heroes, players) ||
          match.frames.heroes.length !== 10 || match.frames.t.length < 2) return;
        view = detlToReplayView(match.frames, players.map(p => p.heroId));
      } catch {
        // Sem dados válidos, o mapa continua com os eventos reais da partida.
      } finally {
        clearTimeout(timer);
        if (active) setResult({ key, view });
      }
    };
    void load();
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [matchId, players, key]);
  return !key ? null : result?.key === key ? result.view : undefined;
}

export function useTimelineWithReplay(data: TimelineData, url: string | null, detlFallback?: boolean): TimelineData {
  const view = useReplayView(url);
  const primary = useMemo(() => view ? replayData(data, view) : view, [data, view]);
  // Só o relatório com autorização explícita tenta o .detl depois de uma falha
  // do STRATZ. As outras telas mantêm a regra de usá-lo apenas se não há URL.
  const fallback = url === null ? detlFallback !== false : detlFallback === true && primary !== undefined && !primary?.positions;
  const detl = useDetlReplayView(data.matchId, data.players, fallback && !data.replay?.positions);
  return useMemo(() => {
    if (primary === undefined || detl === undefined) return data;
    return withReplaySources(data, primary, detl ? replayData(data, detl) : null, detlFallback !== undefined);
  }, [data, primary, detl, detlFallback]);
}
