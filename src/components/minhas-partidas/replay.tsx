"use client";

import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Panel, plate } from "@/components/v2";
import { cn } from "@/lib/utils";
import type { ReplayDoRelatorio } from "@/lib/analise/relatorio/replay";
import { clock } from "@/lib/dota/timeline/instant";
import { PlayControls } from "@/components/match/timeline/controls";
import { InstantMinimap } from "@/components/match/timeline/instant-minimap";
import { StratzCredit } from "@/components/match/timeline/stratz-credit";
import { TimelineSession, useTimelineSession } from "@/components/match/timeline/timeline-session";

const ReplayScene = lazy(() => import("@/components/match/timeline/replay-3d/scene"));
class ComFalha3D extends Component<{ onFailure: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch() { this.props.onFailure(); }
  override render() { return this.state.failed ? null : this.props.children; }
}

export default function RelatorioReplay({ id }: { id: string }) {
  const [state, setState] = useState<ReplayDoRelatorio | "indisponivel" | null>(null);
  const t = useTranslations("minhasPartidas");
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/minhas-partidas/${id}/replay-dados`, { signal: ctrl.signal, cache: "no-store" })
      .then(async res => res.ok ? await res.json() as ReplayDoRelatorio : "indisponivel" as const)
      .then(value => { if (!ctrl.signal.aborted) setState(value); })
      .catch(() => { if (!ctrl.signal.aborted) setState("indisponivel"); });
    return () => ctrl.abort();
  }, [id]);
  if (!state || state === "indisponivel") {
    return <Panel className="px-4 py-3"><p role="status">{t(state ? "replayIndisponivel" : "replayCarregando")}</p></Panel>;
  }
  return (
    <TimelineSession base={state.timeline} url={state.url} firstView="replay" active initialT={state.moments[0]?.start ?? 0} initialSelected={[state.focus]} detlFallback={state.ready3d}>
      <ReplayDoRelatorioView state={state} />
    </TimelineSession>
  );
}

function ReplayDoRelatorioView({ state }: { state: ReplayDoRelatorio }) {
  const { api, data } = useTimelineSession();
  const t = useTranslations("linhaTempo");
  const r = useTranslations("minhasPartidas");
  const [three, setThree] = useState(false);
  const [failed, setFailed] = useState(false);
  const back = useCallback(() => setThree(false), []);
  const fail = useCallback(() => { setThree(false); setFailed(true); }, []);
  const chooseMode = (next: boolean) => {
    if (next === three) return;
    // A troca de visualização não troca a sessão nem a posição no replay.
    api.pin(api.t);
    setThree(next);
    setFailed(false);
  };
  return (
    <Panel className="space-y-3 p-3 md:p-4" onKeyDown={api.onKeyDown} data-report-replay={three ? "3d" : "2d"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={r("replayMomentos")}>
          {state.moments.map(m => (
            <button key={m.key} type="button" className={cn(plate({ kind: "ghost", small: true }), "min-h-11")} onClick={() => { if (api.selected[0] !== state.focus) api.focus(state.focus); api.pin(m.start); }}>
              {r(m.key === "morte" ? "replayMorte" : "replayFarm", { time: clock(m.time) })}
            </button>
          ))}
        </div>
        {state.ready3d && <div className="flex gap-1.5" role="group" aria-label={r("replayModo")}>
          <button type="button" aria-label={t("back2D")} aria-pressed={!three} className={cn(plate({ kind: "ghost", small: true }), "min-h-11 min-w-11")} onClick={() => chooseMode(false)}>2D</button>
          <button type="button" aria-label={t("open3D")} aria-pressed={three} className={cn(plate({ kind: "ghost", small: true }), "min-h-11 min-w-11")} onClick={() => chooseMode(true)}>3D</button>
        </div>}
      </div>
      <div className="relative h-[clamp(19rem,72vw,28rem)] overflow-hidden border border-border-subtle bg-bg-deep">
        {three ? (
          <ComFalha3D onFailure={fail}>
            <Suspense fallback={<p role="status" className="absolute inset-0 grid place-items-center">{t("loading3D")}</p>}>
              <ReplayScene matchId={data.matchId} api={api} onBack={back} onFailure={fail} embedded />
            </Suspense>
          </ComFalha3D>
        ) : (
          <InstantMinimap data={data} t={api.t} selected={api.selected} interactive className="mx-auto max-w-[min(calc(clamp(19rem,72vw,28rem)-3.5rem),100%)] justify-center" />
        )}
      </div>
      {failed && <p role="status" className="text-sm text-text-muted">{t("failed3D")}</p>}
      <input type="range" min={api.start} max={api.end} step={1} value={Math.round(api.t)} onChange={event => api.pin(Number(event.target.value))} aria-label={t("sliderAria")} aria-valuetext={clock(api.t)} className="min-h-8 w-full accent-gold-bright" />
      <div className="flex flex-wrap items-center gap-2">
        <PlayControls api={api} />
        <select aria-label={t("replaySpeed")} className="min-h-11 rounded-sm border border-border-subtle bg-bg-elevated px-2 text-sm" value={api.speed} onChange={event => api.setSpeed(Number(event.target.value))}>
          {[0.5, 1, 2, 4, 8].map(speed => <option value={speed} key={speed}>{speed}×</option>)}
        </select>
      </div>
      {three && <p className="text-xs text-text-muted">{t.rich("credits3D", { oldgrowth: chunks => <a href="https://github.com/sikleq/Oldgrowth">{chunks}</a>, d2edge: chunks => <a href="https://github.com/naps000/dota-edge-replay">{chunks}</a> })}</p>}
      {!three && data.minimap.world && <p className="text-xs text-text-muted">{t.rich("replayMapCredit", { oldgrowth: chunks => <a href="https://github.com/sikleq/Oldgrowth">{chunks}</a> })}</p>}
      {!three && data.replay?.source === "stratz" && <StratzCredit matchId={data.matchId} className="text-xs text-text-muted" />}
    </Panel>
  );
}
