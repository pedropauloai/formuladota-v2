// Aba Gráficos: a chance de vitória, a vantagem de ouro e de XP do time (área com sinal) e as linhas de ouro, XP e
// last hits de cada jogador no tempo. Em pares lado a lado, para caber mais na tela.

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/v2";
import type { AdvantageSeries } from "@/lib/dota/match-stats";
import type { PlayerSeries } from "@/lib/dota/match-series";
import { SignedAreaChart } from "@/components/match/charts/signed-area-chart";
import { MultiLineChart, type ChartLine } from "@/components/match/charts/multi-line-chart";
import { PANEL_TITLE } from "@/components/match/shared";
import { winProbPeakLabel } from "@/lib/dota/win-prob-label";

function ChartPanel({ title, wide = false, children }: { title: string; wide?: boolean; children: ReactNode }) {
  return (
    <Panel as="section" className="h-full p-4" wrapperClassName={cn("min-w-0", wide && "lg:col-span-2")}>
      <h2 className={cn(PANEL_TITLE, "mb-3 text-[1.35rem]")}>{title}</h2>
      {children}
    </Panel>
  );
}

function toLines(series: PlayerSeries[], pick: (s: PlayerSeries) => number[]): ChartLine[] {
  return series.map((s) => ({ name: s.name, color: s.color, heroIcon: s.heroIcon, values: pick(s) }));
}

export function GraphsPanel({ series, advantage }: { series: PlayerSeries[]; advantage: AdvantageSeries }) {
  const t = useTranslations("scoreboard");
  const rad = t("teamRadiant");
  const dire = t("teamDire");
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartPanel title={t("graphWinProb")} wide>
        <SignedAreaChart id="vitoria" label={t("graphWinProb")} data={advantage.winProbRadiant.map((p) => p - 0.5)} format={(n) => winProbPeakLabel(n, rad, dire)} height={160} />
      </ChartPanel>
      <ChartPanel title={t("graphGoldAdv")}>
        <SignedAreaChart id="ouro" label={t("graphGoldAdv")} data={advantage.goldAdv} unit={t("graphUnitGold")} />
      </ChartPanel>
      <ChartPanel title={t("graphXpAdv")}>
        <SignedAreaChart id="xp" label={t("graphXpAdv")} data={advantage.xpAdv} unit="XP" />
      </ChartPanel>
      <ChartPanel title={t("graphGoldPerPlayer")}>
        <MultiLineChart label={t("graphGoldPerPlayer")} lines={toLines(series, (s) => s.gold)} />
      </ChartPanel>
      <ChartPanel title={t("graphXpPerPlayer")}>
        <MultiLineChart label={t("graphXpPerPlayer")} lines={toLines(series, (s) => s.xp)} />
      </ChartPanel>
      <ChartPanel title={t("graphLhPerPlayer")} wide>
        <MultiLineChart label={t("graphLhPerPlayer")} lines={toLines(series, (s) => s.lh)} />
      </ChartPanel>
    </div>
  );
}
