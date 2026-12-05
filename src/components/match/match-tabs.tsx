"use client";

// As abas do placar em placas de metal do kit, acesas em vermelho por baixo na aba aberta. Só a troca de aba roda
// no navegador: cada painel chega pronto do servidor (o elemento, nunca a função). Setas, Home e End andam entre
// as abas, e a troca toca o som de aba do cliente do Dota.

import { createContext, useContext, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import { useSound } from "@/lib/sound/hooks";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { TimelineSession } from "./timeline/timeline-session";
import type { MatchTabId } from "@/lib/dota/match-tabs";

export interface MatchTab {
  id: MatchTabId;
  label: string;
  panel: ReactNode;
}

const STEP: Record<string, (i: number, n: number) => number> = {
  ArrowRight: (i, n) => (i + 1) % n,
  ArrowLeft: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_i, n) => n - 1,
};

interface TabListProps {
  tabs: MatchTab[];
  active: MatchTabId | undefined;
  label: string;
  onSelect: (id: MatchTabId) => void;
}

function TabList({ tabs, active, label, onSelect }: TabListProps) {
  const buttons = useRef(new Map<MatchTabId, HTMLButtonElement>());
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = STEP[event.key];
    const index = tabs.findIndex((tab) => tab.id === active);
    const next = step && index >= 0 ? tabs[step(index, tabs.length)] : undefined;
    if (!next) return;
    event.preventDefault();
    onSelect(next.id);
    buttons.current.get(next.id)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex flex-wrap gap-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          ref={(el) => {
            if (el) buttons.current.set(tab.id, el);
            else buttons.current.delete(tab.id);
          }}
          type="button"
          role="tab"
          id={`aba-${tab.id}`}
          aria-selected={tab.id === active}
          aria-controls={`painel-${tab.id}`}
          tabIndex={tab.id === active ? 0 : -1}
          data-tab={tab.id}
          onClick={(event) => {
            onSelect(tab.id);
            // Com o mouse, a aba não guarda o foco: as setas ficam para o que está dentro dela (o tempo na aba Gráficos).
            if (event.detail > 0) event.currentTarget.blur();
          }}
          className={cn(plate({ kind: "tab" }), "min-h-9 px-3 text-base")}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

const ReplayShortcutContext = createContext<(() => void) | null>(null);

export function MatchReplayShortcut() {
  const open = useContext(ReplayShortcutContext);
  const t = useTranslations("scoreboard");
  if (!open) return null;
  return (
    <button type="button" onClick={open} className={cn(plate({ kind: "ghost", small: true }), "min-h-9 gap-1.5")}>
      <Play size={14} aria-hidden="true" /> {t("tabReplay")}
    </button>
  );
}

export function MatchTabs({ tabs, label, header, notice, timeline, replayUrl }: {
  tabs: MatchTab[]; label: string; header?: ReactNode; notice?: ReactNode; timeline?: TimelineData | null; replayUrl?: string | null;
}) {
  const [active, setActive] = useState<MatchTabId | undefined>(tabs[0]?.id);
  const [firstView, setFirstView] = useState<"graphs" | "replay" | null>(null);
  const play = useSound();
  // A aba escolhida que esta partida não tem (sem a análise do replay) volta para a primeira.
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];
  const select = (id: MatchTabId) => {
    if (id !== current?.id) play("tab");
    if (id === "graphs" || id === "replay") setFirstView((first) => first ?? id);
    setActive(id);
  };
  const openReplay = tabs.some((tab) => tab.id === "replay") ? () => {
    select("replay");
    document.getElementById("aba-replay")?.focus();
  } : null;
  const panel = current ? (
    <div key={current.id} role="tabpanel" id={`painel-${current.id}`} aria-labelledby={`aba-${current.id}`} className="min-w-0">
      {current.panel}
    </div>
  ) : null;
  const initialTimelineView = firstView ?? (current?.id === "graphs" || current?.id === "replay" ? current.id : null);
  return (
    <ReplayShortcutContext.Provider value={openReplay}>
      {header}
      {notice}
      <div className="flex flex-col gap-3">
        <TabList tabs={tabs} active={current?.id} label={label} onSelect={select} />
        {timeline && initialTimelineView ? (
          <TimelineSession base={timeline} url={replayUrl ?? null} firstView={initialTimelineView} active={current?.id === "replay" || current?.id === "graphs"}>
            {panel}
          </TimelineSession>
        ) : panel}
      </div>
    </ReplayShortcutContext.Provider>
  );
}
