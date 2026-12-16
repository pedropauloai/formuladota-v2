"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { TimelineApi } from "../use-timeline";
import { backdrop3D, REPLAY_ASSETS, type Backdrop } from "@/lib/dota/replay-3d/config";
import { loadMatch, loadCreeps } from "@/lib/dota/replay-3d/upstream/load";
import { loadWorld, type World } from "@/lib/dota/replay-3d/upstream/world";
import { findSmokes } from "@/lib/dota/replay-3d/upstream/study";
import type { MatchData, MatchSummary } from "@/lib/dota/replay-3d/upstream/types";
import View3D from "./View3D";
import "./viewer.css";

const SPEEDS = [0.5, 1, 2, 4, 8, 16, 60];
export type ReplaySceneApi = Pick<TimelineApi, "t" | "selected" | "focus" | "playing" | "togglePlay" | "pin" | "speed" | "setSpeed">;

interface Scene { match: MatchData; world: World; backdrop: Backdrop; smokes: ReturnType<typeof findSmokes> }

async function loadScene(matchId: string, signal: AbortSignal): Promise<Scene> {
  const base = `${REPLAY_ASSETS}/timelines/${matchId}`;
  // Model and replay feeds are static, reviewed files under our own origin. No URL arrives from user input.
  const summary = { match_id: matchId, core: base + ".core.detl", creeps: base + ".creeps.detl" } as MatchSummary;
  const match = await loadMatch(summary, signal);
  if (match.meta.match_id !== matchId || match.heroes.length !== 10 || match.frames.t.length < 2 || match.heroes.some((h, i) => h.slot !== i || !/^npc_dota_hero_[a-z0-9_]+$/.test(h.name))) throw new Error("Replay não confere");
  const backdrop = backdrop3D(match.meta.patch);
  if (!backdrop) {
    // Sinal explícito de que falta medir o mapa deste patch base (ex.: 7.43):
    // o viewer cai para o 2D, mas o aviso fica no log do navegador.
    console.warn("[replay-3d] Patch sem mapa 3D medido — falta gerar o mapa:", match.meta.patch);
    throw new Error(`Patch sem mapa 3D: ${match.meta.patch}`);
  }
  const [world, creeps] = await Promise.all([loadWorld(match.meta.patch), loadCreeps(summary, signal)]);
  if (!world || !creeps?.t.length) throw new Error("Dados 3D indisponíveis");
  return { match: { ...match, creeps }, world, backdrop, smokes: findSmokes(match) };
}

export default function ReplayScene({ matchId, api, onBack, onFailure, onReady, overlay, embedded = false }: {
  matchId: string; api: ReplaySceneApi; onBack: () => void; onFailure: () => void; onReady?: () => void; overlay?: ReactNode;
  embedded?: boolean;
}) {
  const t = useTranslations("linhaTempo");
  const [scene, setScene] = useState<Scene | null>(null);
  // O quadro 3D fica escuro/vazio enquanto os modelos dos heróis carregam (~15–20 s): o indicador some só quando
  // eles assentam (ou caem no boneco genérico). Troca de partida zera de novo.
  const [modelsReady, setModelsReady] = useState(false);
  const [firstFrame, setFirstFrame] = useState(false);
  const ready = embedded ? firstFrame : modelsReady;
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => { controller.abort(); onFailure(); }, 20_000);
    loadScene(matchId, controller.signal).then((result) => {
      if (!controller.signal.aborted) { setScene(result); setModelsReady(false); setFirstFrame(false); }
    }).catch(() => {
      if (!controller.signal.aborted) onFailure();
    }).finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, [matchId, onFailure]);
  const selected = api.selected[0] ?? null;
  // Também cobre ausência de WebGL e o carregamento incompleto dos modelos.
  useEffect(() => {
    if (!embedded || ready) return;
    const timer = setTimeout(onFailure, 45_000);
    return () => clearTimeout(timer);
  }, [embedded, ready, onFailure]);
  return (
    <>
      <div className={embedded ? "fd-replay-shell mapwrap is3d is-embedded" : "fd-replay-shell mapwrap is3d"} aria-label={t("open3D")} data-replay-3d-ready={ready || undefined} data-replay-3d-models={modelsReady || undefined}>
        {!scene && <p role="status" className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-white">{t("loading3D")}</p>}
        {scene && (
            <View3D embedded={embedded} d={scene.match} world={scene.world} backdrop={scene.backdrop} smokes={scene.smokes} onFailure={onFailure}
              onFirstFrame={() => { setFirstFrame(true); if (embedded) onReady?.(); }}
              onModelsReady={() => { setModelsReady(true); if (!embedded) onReady?.(); }}
              getT={() => api.t} getSel={() => selected} getFollow={() => !embedded && selected !== null} getVision={() => "off"}
              sel={selected} onSelect={api.focus} playing={api.playing} onToggle={api.togglePlay}
              onSeek={api.pin} speed={api.speed} onSpeed={api.setSpeed} speeds={SPEEDS} />
        )}
        {scene && !ready && (
          <div role="status" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-bg-deep/80 px-4 text-center">
            <span className="size-8 animate-spin rounded-full border-2 border-white/20 border-t-gold-bright" aria-hidden="true" />
            <p className="text-sm text-white">{t("loading3D")}</p>
          </div>
        )}
      </div>
      {!embedded && <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button className="rounded border border-white/30 bg-black/80 px-2 py-1.5 text-xs text-white" type="button" onClick={onBack}>{t("back2D")}</button>
      </div>}
      {scene && overlay}
    </>
  );
}
