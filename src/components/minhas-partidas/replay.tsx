"use client";

import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { replayUrl } from "@/lib/dota/timeline/replay-links";
import { Lances, LeituraDoLance } from "./replay-lances";
import { Panel, plate, textLink } from "@/components/v2";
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
      <PainelDoReplay focus={state.focus} moments={state.moments} ready3d={state.ready3d} />
    </TimelineSession>
  );
}

type PainelProps = Pick<ReplayDoRelatorio, "focus" | "moments" | "ready3d"> & { sample?: boolean };

export function PainelDoReplay({ focus, moments, ready3d, sample }: PainelProps) {
  const { api, data } = useTimelineSession();
  const [active, setActive] = useState(() => moments.find(m => api.t >= m.start && api.t <= m.time) ?? moments[0]);
  const seek = (t: number) => {
    if (api.selected[0] !== focus) api.focus(focus);
    api.pin(t);
  };
  const common = { data, focus, sample };
  return (
    <Panel className="p-3 md:p-4" onKeyDown={api.onKeyDown} data-report-panel={sample ? "amostra" : "partida"}>
      <div className={cn("grid min-w-0 gap-4", active && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)_minmax(0,1fr)] xl:gap-5")}>
        {active && <Lances {...common} moments={moments} active={active} onSelect={m => { setActive(m); seek(m.start); }} />}
        <Palco ready3d={ready3d} sample={sample} />
        {active && <LeituraDoLance {...common} active={active} onSeek={seek} onReview={() => { seek(active.start); api.togglePlay(); }} />}
      </div>
    </Panel>
  );
}

function Palco({ ready3d, sample }: Pick<PainelProps, "ready3d" | "sample">) {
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
    <div className="min-w-0 space-y-1" data-report-replay={three ? "3d" : "2d"}>
      <div className="flex flex-wrap items-center justify-between gap-1 pb-1">
        {ready3d && <div className="flex gap-1" role="group" aria-label={r("replayModo")}>
          <button type="button" aria-label={t("back2D")} aria-pressed={!three} className={cn(plate({ kind: "tab", small: true }), "min-h-10 min-w-11 aria-pressed:text-gold-bright")} onClick={() => chooseMode(false)}>2D</button>
          <button type="button" aria-label={t("open3D")} aria-pressed={three} className={cn(plate({ kind: "tab", small: true }), "min-h-10 min-w-11 aria-pressed:text-gold-bright")} onClick={() => chooseMode(true)}>3D</button>
        </div>}
        {sample && <Link className={cn(textLink, "min-h-10")} prefetch={false} href={replayUrl(data.matchId, { t: api.t, heroi: api.selected[0] })}>{r("replayFull")}</Link>}
      </div>
      <div className={cn("relative border border-border-subtle bg-bg-deep", three && "h-[clamp(17rem,46dvh,32rem)] overflow-hidden")}>
        {three ? (
          <ComFalha3D onFailure={fail}>
            <Suspense fallback={<p role="status" className="absolute inset-0 grid place-items-center">{t("loading3D")}</p>}>
              <ReplayScene matchId={data.matchId} api={api} onBack={back} onFailure={fail} embedded />
            </Suspense>
          </ComFalha3D>
        ) : (
          <InstantMinimap data={data} t={api.t} selected={api.selected} interactive followOnOpen
            className="mx-auto relative max-w-[clamp(19rem,58dvh,35rem)] justify-center [&>div:last-child]:absolute [&>div:last-child]:right-2 [&>div:last-child]:bottom-2" />
        )}
      </div>
      {failed && <p role="status" className="text-sm text-text-muted">{t("failed3D")}</p>}
      <input type="range" min={api.start} max={api.end} step={1} value={Math.round(api.t)} onChange={event => api.pin(Number(event.target.value))} aria-label={t("sliderAria")} aria-valuetext={clock(api.t)} className="min-h-8 w-full accent-gold-bright" />
      <div className="flex flex-wrap items-center gap-2">
        <PlayControls api={api} className="max-w-full flex-wrap max-sm:[&>button:last-child]:hidden" />
        <select aria-label={t("replaySpeed")} onKeyDown={e => e.stopPropagation()} className="min-h-11 rounded-sm max-sm:px-1 border border-border-subtle bg-bg-elevated px-2 text-sm" value={api.speed} onChange={event => api.setSpeed(Number(event.target.value))}>
          {[0.5, 1, 2, 4, 8].map(speed => <option value={speed} key={speed}>{speed}×</option>)}
        </select>
      </div>
      {three && <p className="text-xs text-text-muted">{t.rich("credits3D", { oldgrowth: chunks => <a href="https://github.com/sikleq/Oldgrowth">{chunks}</a>, d2edge: chunks => <a href="https://github.com/naps000/dota-edge-replay">{chunks}</a> })}</p>}
      {!three && data.minimap.world && <p className="text-xs text-text-muted">{t("replayMapCredit", { oldgrowth: "Oldgrowth" })}</p>}
      {!three && data.replay?.source === "stratz" && <StratzCredit matchId={data.matchId} className="text-xs text-text-muted" />}
    </div>
  );
}
