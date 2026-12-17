// A tela do placar pós-jogo no design 2.0: o invólucro da página (cresce 1,33x em tela de 1440 de altura), o
// brilho do alto na cor de quem venceu, o topo com o placar, um aviso opcional (os banidos da partida) e as abas.
// Serve às partidas do site (com MMR) e às com a galera (sem MMR).

import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { MATCH_TABS } from "@/lib/dota/match-tabs";
import { MatchTabs } from "@/components/match/match-tabs";
import { TAB_LABEL, renderPanel, type MatchData } from "@/components/match/match-panels";

// O brilho do alto acende do lado de quem venceu; sem resultado, o vermelho da marca no meio.
function topGlow(radiantWin: boolean | null): string {
  if (radiantWin === true) return "bg-[radial-gradient(50%_65%_at_25%_0%,var(--color-play-primary-glow),transparent_72%)]";
  if (radiantWin === false) return "bg-[radial-gradient(50%_65%_at_75%_0%,var(--color-brand-primary-glow),transparent_72%)]";
  return "bg-[radial-gradient(55%_65%_at_50%_0%,var(--color-brand-primary-glow),transparent_72%)]";
}

export async function MatchScreen({ header, notice, data }: { header: ReactNode; notice?: ReactNode; data: MatchData }) {
  const t = await getTranslations("scoreboard");
  const ids = data.tabs ?? MATCH_TABS;
  const tabs = ids.map((id) => ({ id, label: t(TAB_LABEL[id]), panel: renderPanel(id, data) }));
  return (
    <MatchFrame radiantWin={data.radiantWin}>
      {/* Outra partida (pelo card ao lado) abre de novo na visão geral. */}
      <MatchTabs key={data.dotaMatchId} tabs={tabs} label={t("tabsAria")} header={header} notice={notice} timeline={data.timeline} replayUrl={data.replay ?? null} />
    </MatchFrame>
  );
}

/** O invólucro do design 2.0, também para a partida que ainda espera o placar. */
export function MatchFrame({ radiantWin = null, children, report = false }: { radiantWin?: boolean | null; children: ReactNode; report?: boolean }) {
  return (
    <div data-estatistica className={cn(
      v2Page, "relative isolate flex w-full min-w-0 flex-col",
      // Na amostra, reserve espaço para os painéis fixos e, no celular, os lances abaixo do mapa.
      report
        ? "gap-2 px-2 pb-3 max-lg:[--report-workspace-head:19rem] md:px-4 2xl:px-6"
        : "mx-auto max-w-[84rem] gap-3 overflow-x-clip px-4 py-3 md:px-8 md:py-4 min-[2600px]:max-w-[1500px]",
    )}>
      <div aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 top-0 z-[var(--z-atmosphere)] h-[420px]", topGlow(radiantWin))} />
      {children}
    </div>
  );
}
