// A aba Build: a linha da janela (datas, patch, faixa e partidas), os avisos (patch sem semana inteira, Imortal
// com a build de Divino e Imortal, pouca amostra, dado chegando), os itens e, embaixo, habilidades e talentos. Em
// 3440 os confrontos resumidos viram a terceira coluna, em vez de esticar a grade.

import { AlertTriangle, Info } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { Faixa } from "@/lib/dota/hero-meta/faixas";
import type { HeroPageData } from "@/lib/dota/hero-meta/page-data";
import { heroHref, type HeroPageState } from "@/lib/dota/hero-meta/url-state";
import { formatMetaDay } from "@/lib/dota/meta-period";
import { pageLocale } from "../meta-header";
import { faixaLabels } from "../faixa-label";
import { ItemsPanel } from "./hero-build-items";
import { SkillsPanel, TalentsPanel } from "./hero-build-skills";
import { MatchupSummary } from "./hero-matchups";

// A faixa ao lado, com mais partidas, para quem caiu numa combinação de pouca amostra.
const NEIGHBOR: Record<Faixa, Faixa> = { imm: "di", di: "la", la: "ca", ca: "la", hg: "ca" };

function Note({ warn, children }: { warn?: boolean; children: React.ReactNode }) {
  return (
    <p className={cn("flex items-start gap-2 font-body text-[0.8rem]", warn ? "text-warning" : "text-text-muted")}>
      {warn ? <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> : <Info size={14} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />}
      <span>{children}</span>
    </p>
  );
}

async function WindowLine({ data }: { data: HeroPageData }) {
  const [t, tm, locale, labels] = await Promise.all([getTranslations("metaHero"), getTranslations("meta"), pageLocale(), faixaLabels()]);
  const w = data.window;
  if (!w || !data.build) return null;
  const start = formatMetaDay(w.start, locale);
  const end = formatMetaDay(w.end, locale);
  const current = [...data.patches].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0]?.name ?? "";
  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-body text-[0.8rem] text-text-body">
        <span>{t("buildWindow", { start, end, patch: w.patch, faixa: labels[data.pair] })}</span>
        <span className="rounded-sm border border-border-strong bg-bg-deep/60 px-2 py-0.5 font-semibold tabular-nums text-gold">
          {tm("matches", { count: data.build.matches })}
        </span>
      </p>
      {w.fallback && <Note warn>{t("buildFallback", { current, patch: w.patch, start, end })}</Note>}
      {data.faixa === "imm" && <Note>{t("buildPairNote")}</Note>}
    </div>
  );
}

export async function BuildTab({ data, state, slug }: { data: HeroPageData; state: HeroPageState; slug: string }) {
  const [t, labels] = await Promise.all([getTranslations("metaHero"), faixaLabels()]);
  if (!data.build) {
    return <Note warn={!data.arriving}>{data.arriving ? t("buildArriving") : t("buildEmpty")}</Note>;
  }
  const neighbor = NEIGHBOR[data.faixa];
  return (
    <div className="flex flex-col gap-4">
      <WindowLine data={data} />
      {data.build.low && (
        <Note warn>
          {t("buildLow", { count: data.build.matches })}{" "}
          <Link href={heroHref(slug, { ...state, position: data.position }, { faixa: neighbor })} className="font-semibold text-text-display underline decoration-gold/60 underline-offset-4 hover:decoration-gold">
            {t("buildLowNeighbor", { faixa: labels[neighbor] })}
          </Link>
        </Note>
      )}
      <ItemsPanel build={data.build} />
      <div className="grid grid-cols-2 gap-4 max-lg:grid-cols-1 min-[2600px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <SkillsPanel heroId={data.heroId} build={data.build} skills={data.skills} />
        <TalentsPanel heroId={data.heroId} build={data.build} />
        {data.matchups && (
          <div className="hidden min-[2600px]:block">
            <MatchupSummary data={data} />
          </div>
        )}
      </div>
    </div>
  );
}
