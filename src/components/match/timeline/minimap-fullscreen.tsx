"use client";

// O minimapa em tela cheia, com os comandos do tempo (tocar, os passos e a barra do tempo) e os heróis para pôr em
// foco: o mesmo instante e o mesmo foco da aba. Pede a tela cheia do navegador; Esc ou o X voltam para a aba.

import { useEffect, useEffectEvent } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { plate, v2Page } from "@/components/v2";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { clock } from "@/lib/dota/timeline/instant";
import type { Team, TimelineData } from "@/lib/dota/timeline/types";
import { cn } from "@/lib/utils";
import { PlayControls } from "./controls";
import { InstantFacts } from "./instant-facts";
import { InstantMinimap } from "./instant-minimap";
import { StratzCredit } from "./stratz-credit";
import type { TimelineApi } from "./use-timeline";

async function quietly(action: () => Promise<void> | undefined): Promise<void> {
  try {
    await action();
  } catch {
    // Sem permissão (iframe, navegador antigo): o mapa ocupa a janela do mesmo jeito.
  }
}

/** A tela cheia do navegador enquanto o mapa está aberto; sair dela (Esc, F11) fecha o mapa. Pede a da página
 *  inteira: o mapa nasce num portal depois deste efeito, e com a página em tela cheia a dica do mouse continua por cima. */
function useBrowserFullscreen(onClose: () => void) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    let entered = false;
    const onChange = () => {
      if (document.fullscreenElement) entered = true;
      else if (entered) close();
    };
    document.addEventListener("fullscreenchange", onChange);
    if (!document.fullscreenElement) void quietly(() => document.documentElement.requestFullscreen());
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      if (document.fullscreenElement) void quietly(() => document.exitFullscreen());
    };
  }, []);
}

function HeroToggles({ data, api }: { data: TimelineData; api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  return (
    <div className="flex flex-col gap-3">
      {(["radiant", "dire"] as Team[]).map((team) => (
        <div key={team} role="group" aria-label={t(team)} className="flex flex-col gap-1">
          <span className={cn("font-display text-[0.7rem] font-semibold uppercase tracking-[0.14em]", team === "radiant" ? "text-play-primary" : "text-brand-text")}>{t(team)}</span>
          {data.players.filter((p) => p.team === team).map((p) => {
            const order = api.selected.indexOf(p.index);
            return (
              <button
                key={p.index}
                type="button"
                aria-pressed={order !== -1}
                onClick={() => api.toggle(p.index)}
                {...dicaHeroi(p.heroId, { focavel: false, lado: "right" })}
                className={cn(
                  "flex min-h-9 items-center gap-2 rounded-sm px-1.5 text-left ring-1 ring-transparent transition-[opacity,box-shadow] duration-(--motion-duration-micro) hover:bg-bg-elevated",
                  order === 0 && "ring-gold-bright",
                  order >= 1 && "ring-text-display",
                  api.selected.length > 0 && order === -1 && "opacity-45 hover:opacity-80",
                )}
              >
                {p.heroIcon && <Image src={p.heroIcon} alt="" width={24} height={24} unoptimized className="size-6 shrink-0 rounded-sm" />}
                <span className="min-w-0 flex-1 truncate font-body text-sm text-text-body">{p.heroName}</span>
                <span className="h-1 w-3 shrink-0 rounded-full" style={{ backgroundColor: p.color }} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function TimeBar({ api }: { api: TimelineApi }) {
  const t = useTranslations("linhaTempo");
  return (
    <input
      type="range"
      min={0}
      max={api.end}
      step={1}
      value={Math.round(api.t)}
      onChange={(e) => api.pin(Number(e.target.value))}
      aria-label={t("sliderAria")}
      aria-valuetext={clock(api.t)}
      className="h-2 w-full cursor-pointer accent-gold-bright"
    />
  );
}

export function MinimapFullscreen({ data, api, onClose }: { data: TimelineData; api: TimelineApi; onClose: () => void }) {
  const t = useTranslations("linhaTempo");
  useBrowserFullscreen(onClose);
  return (
    <BaseDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <BaseDialog.Portal>
        <BaseDialog.Popup className="fixed inset-0 z-[var(--z-takeover)] flex flex-col gap-3 bg-bg-base p-4 outline-none">
          <BaseDialog.Title className="sr-only">{t("fullscreenAria")}</BaseDialog.Title>
          {/* Os comandos crescem 1,33x na tela de 1440 de altura, como o resto da página (o mapa já ocupa a altura). */}
          <header className={cn(v2Page, "flex items-center justify-between gap-4")}>
            <PlayControls api={api} />
            <BaseDialog.Close aria-label={t("fullscreenClose")} title={t("fullscreenClose")} className={cn(plate({ kind: "ghost", small: true }), "min-h-9 min-w-9 px-0")}>
              <X size={18} aria-hidden="true" />
            </BaseDialog.Close>
          </header>
          <div className="flex min-h-0 flex-1 justify-center gap-6">
            <div className="aspect-square h-full max-w-[calc(100vw-26rem)]">
              <InstantMinimap data={data} t={api.t} selected={api.selected} heroSize={3.6} className="size-full" />
            </div>
            <aside className={cn(v2Page, "flex w-64 shrink-0 flex-col gap-4 overflow-y-auto")}>
              <HeroToggles data={data} api={api} />
              <InstantFacts data={data} t={api.t} />
              {data.replay?.source === "stratz" && <StratzCredit matchId={data.matchId} />}
            </aside>
          </div>
          <div className={v2Page}>
            <TimeBar api={api} />
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
