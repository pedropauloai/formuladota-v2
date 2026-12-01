"use client";

// O equilíbrio da partida na aba MMR: o MMR médio de cada time e por que o resultado (Elo) valeu mais ou menos.
// A chance esperada é a do Elo: 400 de diferença deixam o favorito umas 10 vezes mais provável.

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Scale } from "lucide-react";
import { Panel } from "@/components/v2";
import { PANEL_TITLE } from "@/components/match/shared";

function Average({ label, value }: { label: string; value: number }) {
  return (
    <span className="flex flex-col items-center gap-1">
      <span className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">{label}</span>
      <span className="font-display-condensed text-[2.4rem] leading-none tabular-nums text-gold">{value}</span>
    </span>
  );
}

export function MmrBalance({ radiantAvg, direAvg, radiantWon }: { radiantAvg: number; direAvg: number; radiantWon: boolean | null }) {
  const t = useTranslations("scoreboard");
  const diff = Math.abs(radiantAvg - direAvg);
  const favRadiant = radiantAvg >= direAvg;
  const favAvg = favRadiant ? radiantAvg : direAvg;
  const undAvg = favRadiant ? direAvg : radiantAvg;
  const favChance = Math.round((1 / (1 + Math.pow(10, (undAvg - favAvg) / 400))) * 100);
  const favWon = radiantWon == null ? null : favRadiant === radiantWon;
  const strong = (c: ReactNode) => <strong className="text-text-display">{c}</strong>;
  const gold = (c: ReactNode) => <strong className="text-gold">{c}</strong>;

  return (
    <Panel as="section" className="flex flex-col gap-3 p-4">
      <h2 className={`${PANEL_TITLE} flex items-center gap-2 text-[1.35rem]`}>
        <Scale size={16} className="text-brand-primary" aria-hidden="true" />
        {t("mmrBalanceTitle")}
      </h2>
      <div className="flex items-end justify-center gap-8">
        <Average label={t("teamRadiant")} value={radiantAvg} />
        <span className="pb-2 font-display text-xs font-semibold uppercase tracking-[0.14em] text-text-faded">{t("mmrAvgLabel")}</span>
        <Average label={t("teamDire")} value={direAvg} />
      </div>
      <p className="font-body text-sm leading-relaxed text-text-muted">
        {diff < 100 ? (
          t.rich("mmrBalanceEven", { diff, strong })
        ) : (
          <>
            {t.rich("mmrBalanceFav", { favName: favRadiant ? t("teamRadiant") : t("teamDire"), favAvg, undAvg, favChance, strong, gold })}
            {favWon == null ? null : favWon ? t("mmrFavWon") : t("mmrUnderdogWon")}
          </>
        )}
      </p>
    </Panel>
  );
}
