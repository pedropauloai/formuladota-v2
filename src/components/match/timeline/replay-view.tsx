// O viewer da página dedicada de replay (/partida/historico/<id>/replay).
// É a antiga aba "Replay" (TimelinePanel mode="replay", do PR #301) mudada
// para cá, com o mapa como protagonista — e é o ÚNICO lugar onde mapa +
// timeline vivem. A aba Gráficos fica só com os gráficos (TimelinePanel
// virou só-gráficos; ver APLICAR.md).
//
// O que o D2Edge tem e aqui também tem: mapa grande, play/pausa, velocidades,
// atalhos (Espaço, setas, F próxima luta, N próxima morte, I próximo item),
// deep link ?t= (sincronizado na URL enquanto pausado) e botão Compartilhar,
// zoom/pan/pinch/seguir no mapa, tela cheia, troca 2D/3D no mesmo segundo
// (quando a partida tem 3D liberado) e overlay de vantagem opcional.

"use client";

import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Maximize2, Share2 } from "lucide-react";
import { Panel, plate } from "@/components/v2";
import { clock } from "@/lib/dota/timeline/instant";
import { nextFightStart } from "@/lib/dota/timeline/replay-navigation";
import { eventoAnterior, proximoEvento, replayUrl } from "@/lib/dota/timeline/replay-links";
import { cn } from "@/lib/utils";
import { PlayControls } from "./controls";
import { FightLane, ObjectiveLane } from "./event-lane";
import { HeroFilter, NO_FILTER, type HeroFilterValue } from "./hero-filter";
import { InstantFacts } from "./instant-facts";
import { InstantMinimap } from "./instant-minimap";
import { MapLegend } from "./map-legend";
import { MinimapFullscreen } from "./minimap-fullscreen";
import { ReplayEventFeed } from "./replay-event-feed";
import { ReplayGraphOverlay } from "./replay-graph-overlay";
import { StratzCredit } from "./stratz-credit";
import { TimeAxis, TimeFrame } from "./time-frame";
import { useTimelineSession } from "./timeline-session";

// Sem WebGL, replay packs ou manifestos de modelo até o viewer escolher 3D.
const ReplayScene = lazy(() => import("./replay-3d/scene"));
class ReplayImportBoundary extends Component<{ onFailure: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch() { this.props.onFailure(); }
  override render() { return this.state.failed ? null : this.props.children; }
}

export function ReplayView({ showReplay3D = false }: { showReplay3D?: boolean }) {
  const t = useTranslations("linhaTempo");
  const { data, api } = useTimelineSession();
  const nextFight = nextFightStart(data.fights, api.t);
  const [filter, setFilter] = useState<HeroFilterValue>(NO_FILTER);
  const [showOverlay, setShowOverlay] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  // 3D é o padrão quando a partida tem 3D liberado (Pedro, 06/12/2026): o 2D
  // continua a um clique (Voltar ao 2D), e se o 3D falhar a página volta ao 2D sozinha.
  const [use3d, setUse3d] = useState(showReplay3D);
  const [failed3d, setFailed3d] = useState(false);
  const [copied, setCopied] = useState(false);
  const has3d = showReplay3D;
  const hasOverlay = data.advantage.gold.length > 1 || data.advantage.xp.length > 1;
  const overlay = hasOverlay && showOverlay
    ? <ReplayGraphOverlay data={data} api={api} onClose={() => setShowOverlay(false)} />
    : null;
  const { setSpeed } = api;
  const close3D = useCallback(() => { setUse3d(false); setSpeed(1); }, [setSpeed]);
  const fail3D = useCallback(() => { setFailed3d(true); close3D(); }, [close3D]);
  const closeFullscreen = useCallback(() => setFullscreen(false), []);

  const foco = filter.player ?? (api.selected.length === 1 ? api.selected[0] ?? null : null);
  const jump = useCallback((kind: "luta" | "morte" | "item", dir: 1 | -1) => {
    const kinds = kind === "luta" ? ["luta"] as const : kind === "morte" ? ["morte"] as const : ["item"] as const;
    const alvo = dir === 1 ? proximoEvento(data, api.t, kinds, foco) : eventoAnterior(data, api.t, kinds, foco);
    if (alvo) api.pin(alvo.t);
  }, [data, api, foco]);

  // Atalhos do viewer (além dos da api.onKeyDown: Espaço, Home/End, Esc).
  // F: próxima luta (Shift+F: anterior). N: próxima morte. I: próximo item.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable='true']") || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.code === "KeyF") { e.preventDefault(); jump("luta", e.shiftKey ? -1 : 1); }
      else if (e.code === "KeyN") { e.preventDefault(); jump("morte", e.shiftKey ? -1 : 1); }
      else if (e.code === "KeyI") { e.preventDefault(); jump("item", e.shiftKey ? -1 : 1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [jump]);

  // Guarda ?t= (e ?heroi=) na URL enquanto pausado, para compartilhar o instante.
  // Debounce: o navegador limita replaceState.
  useEffect(() => {
    if (api.playing) return;
    const id = setTimeout(() => {
      const u = new URL(window.location.href);
      u.searchParams.set("t", String(Math.round(api.t)));
      if (foco !== null) u.searchParams.set("heroi", String(foco));
      else u.searchParams.delete("heroi");
      window.history.replaceState(null, "", u.toString());
    }, 400);
    return () => clearTimeout(id);
  }, [api.t, api.playing, foco]);

  const share = async () => {
    const url = replayUrl(data.matchId, { t: Math.round(api.t), heroi: foco });
    try {
      await navigator.clipboard.writeText(new URL(url, window.location.origin).toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Sem permissão de clipboard: o ?t= já está na URL para copiar na mão.
    }
  };

  return (
    <Panel className="flex flex-col gap-3 p-3" onKeyDown={api.onKeyDown}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <PlayControls api={api} />
          <select className="rounded border border-border-subtle bg-bg-elevated px-2 py-1.5 text-sm" aria-label={t("replaySpeed")} value={api.speed} onChange={(event) => api.setSpeed(Number(event.target.value))}>
            {[0.5, 1, 2, 4, 8, 16, 60].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
          </select>
          {nextFight !== null && <button type="button" onClick={() => api.pin(nextFight)} className={cn(plate({ kind: "ghost", small: true }), "min-h-9")}>{t("nextFight")}</button>}
          <button type="button" onClick={() => jump("morte", -1)} aria-label={t("replayPrevDeath")} title={t("replayPrevDeath")} className={cn(plate({ kind: "ghost", small: true }), "min-h-9 min-w-9 px-0")}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => jump("morte", 1)} aria-label={t("replayNextDeath")} title={t("replayNextDeath")} className={cn(plate({ kind: "ghost", small: true }), "min-h-9 min-w-9 px-0")}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
        <button type="button" onClick={share} className={cn(plate({ kind: "ghost", small: true }), "min-h-9 gap-1.5")}>
          <Share2 size={14} aria-hidden="true" /> {copied ? t("replayCopied") : t("replayShare")}
        </button>
      </div>

      {/* O mapa é o protagonista da página: 72rem de largura máxima (Pedro 2026-12-06 —
          antes 46rem, pequeno demais). O teto é o MatchFrame (84rem); 2D segue quadrado
          e 3D segue 16:9, só maiores. */}
      <div className="mx-auto w-full max-w-[72rem]">
        {has3d && use3d ? (
          <ReplayImportBoundary onFailure={fail3D}>
            <Suspense fallback={<p role="status" className="p-4 text-sm">{t("loading3D")} <button type="button" onClick={close3D}>{t("back2D")}</button></p>}>
              <ReplayScene matchId={data.matchId} api={api} onBack={close3D} onFailure={fail3D} overlay={overlay} />
            </Suspense>
          </ReplayImportBoundary>
        ) : (
          <>
            <InstantMinimap data={data} t={api.t} selected={api.selected} interactive>
              <button
                type="button"
                onClick={() => setFullscreen(true)}
                aria-label={t("fullscreen")}
                title={t("fullscreen")}
                className={cn(plate({ kind: "ghost", small: true }), "min-h-8 min-w-8 bg-bg-deep/80 px-0")}
              >
                <Maximize2 size={14} aria-hidden="true" />
              </button>
              {has3d && <button type="button" title={t("open3D")} className={cn(plate({ kind: "ghost", small: true }), "min-h-8 bg-bg-deep/80")} onClick={() => { setFailed3d(false); setSpeed(1); setUse3d(true); }}>3D</button>}
            </InstantMinimap>
            {overlay}
            {data.replay?.source === "stratz" && <StratzCredit matchId={data.matchId} className="mt-1 block text-[0.68rem] text-text-muted" />}
          </>
        )}
        {failed3d && <p role="status" className="text-xs text-text-muted">{t("failed3D")}</p>}
        {has3d && use3d && <p className="text-xs text-text-muted">{t.rich("credits3D", { oldgrowth: (chunks) => <a href="https://github.com/sikleq/Oldgrowth">{chunks}</a>, d2edge: (chunks) => <a href="https://github.com/naps000/dota-edge-replay">{chunks}</a> })}</p>}
        {data.minimap.world && !use3d && (
          <p className="mt-1 text-xs text-text-muted">
            {t.rich("replayMapCredit", { oldgrowth: (chunks) => <a href="https://github.com/sikleq/Oldgrowth">{chunks}</a> })}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-3">
          {/* O botão do gráfico fica aqui, abaixo do mapa e junto do gráfico e das faixas (Pedro, 06/12/2026) —
              antes ele estava na barra de cima, acima do mapa. O comportamento é o mesmo: mostrar/ocultar o gráfico. */}
          {hasOverlay && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" aria-pressed={showOverlay} onClick={() => setShowOverlay(!showOverlay)} className={cn(plate({ kind: "ghost", small: true }), "min-h-9")}>{t("replayOverlay")}</button>
            </div>
          )}
          <input type="range" min={api.start} max={api.end} value={Math.round(api.t)} onChange={(event) => api.pin(Number(event.target.value))} aria-label={t("sliderAria")} aria-valuetext={clock(api.t)} className="w-full accent-gold-bright" />
          <TimeFrame api={api} left={48} right={10} label={t("sliderAria")} hideSlider className="mt-6">
            <FightLane data={data} api={api} className="mt-2" />
            <ObjectiveLane data={data} api={api} className="mt-1" />
            <TimeAxis api={api} />
          </TimeFrame>
          <HeroFilter data={data} api={api} value={filter} onChange={setFilter} />
        </div>
        <aside className="flex min-w-0 flex-col gap-4">
          <InstantFacts data={data} t={api.t} />
          <ReplayEventFeed data={data} api={api} filter={filter} />
        </aside>
      </div>
      {/* A legenda fica no fim da página, abaixo do gráfico e das faixas (Pedro, 06/12/2026),
          sempre visível, valendo para o 2D e para o 3D. */}
      <MapLegend />
      {fullscreen && <MinimapFullscreen data={data} api={api} onClose={closeFullscreen} />}
    </Panel>
  );
}
