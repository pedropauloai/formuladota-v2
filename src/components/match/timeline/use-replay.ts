"use client";

// A reprodução do STRATZ (heróis no mapa, nível e chance de vitória), buscada quando a aba Gráficos abre: o painel
// só monta com a aba aberta. Sem a reprodução ou com falha, a aba segue com o que veio do servidor.

import { useEffect, useMemo, useState } from "react";
import { parseReplayView, type ReplayView } from "@/lib/dota/timeline/replay";
import type { TimelineData } from "@/lib/dota/timeline/types";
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

/** A linha do tempo com a reprodução junto, quando ela chega. */
export function useTimelineWithReplay(data: TimelineData, url: string | null): TimelineData {
  const view = useReplayView(url);
  return useMemo(() => (view ? { ...data, replay: replayData(data, view) } : data), [data, view]);
}
