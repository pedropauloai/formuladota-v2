// As abas Mudanças do patch (as notas oficiais da Valve em português, do patch atual e do anterior) e Tendência
// (o herói na função em cada faixa, cada uma no período do patch dela, com a linha dos últimos 14 dias).

import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import type { HeroPageData } from "@/lib/dota/hero-meta/page-data";
import type { PatchNoteSection } from "@/lib/dota/hero-meta/valve-patches";
import { formatMetaDay } from "@/lib/dota/meta-period";
import { LetterBadge, Sparkline, fmtNum, fmtPct } from "../meta-parts";
import { pageLocale, roleKey } from "../meta-header";
import { faixaLabels } from "../faixa-label";
import { AbilityIcon, PanelTitle, abilityName } from "./hero-parts";
import { TH } from "@/components/match/shared";

type T = Awaited<ReturnType<typeof getTranslations<"metaHero">>>;

function SectionTitle({ heroId, section, t }: { heroId: number; section: PatchNoteSection; t: T }) {
  if (section.kind === "ability" && section.abilityId !== null) {
    return (
      <span className="flex items-center gap-2">
        <AbilityIcon heroId={heroId} id={section.abilityId} size={26} />
        <span className="font-body text-sm font-semibold text-text-display">{abilityName(heroId, section.abilityId)}</span>
      </span>
    );
  }
  return <span className="font-body text-sm font-semibold text-text-display">{section.kind === "talent" ? t("patchTalents") : t("patchHero")}</span>;
}

function Section({ heroId, section, t }: { heroId: number; section: PatchNoteSection; t: T }) {
  return (
    <div className="flex flex-col gap-1.5">
      <SectionTitle heroId={heroId} section={section} t={t} />
      <ul className="flex flex-col gap-1 pl-1">
        {section.lines.map((line, i) => (
          <li key={i} className="flex flex-col font-body text-[0.85rem] leading-snug text-text-body" style={{ paddingLeft: `${(line.indent - 1) * 1.25}rem` }}>
            <span className="before:mr-2 before:text-gold before:content-['•']">{line.text}</span>
            {line.info && <span className="pl-4 text-xs text-text-faded">{line.info}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export async function PatchTab({ data, heroName }: { data: HeroPageData; heroName: string }) {
  const t = await getTranslations("metaHero");
  if (!data.notes || data.notes.length === 0) return <p className="font-body text-sm text-text-muted">{t("patchEmpty")}</p>;
  return (
    <div className="flex flex-col gap-4">
      {data.notes.map((n) => (
        <section key={n.patch} className={cn(panel("neutral"), "flex flex-col")}>
          <PanelTitle>{t("patchTitle", { patch: n.patch })}</PanelTitle>
          <div className="flex flex-col gap-4 px-4 py-4">
            {n.sections.length === 0 ? (
              <p className="font-body text-sm text-text-muted">{t("patchNone", { hero: heroName, patch: n.patch })}</p>
            ) : (
              n.sections.map((s, i) => <Section key={`${s.kind}-${s.abilityId ?? i}`} heroId={data.heroId} section={s} t={t} />)
            )}
          </div>
        </section>
      ))}
      <p className="font-body text-xs text-text-faded">{t("patchSource")}</p>
    </div>
  );
}

export async function TrendTab({ data, heroName }: { data: HeroPageData; heroName: string }) {
  const [t, tm, locale, labels] = await Promise.all([getTranslations("metaHero"), getTranslations("meta"), pageLocale(), faixaLabels()]);
  const role = tm(roleKey(String(data.position) as "1"));
  const rows = data.trend ?? [];
  return (
    <section className={cn(panel("neutral"), "flex flex-col")}>
      <PanelTitle aside={t("trendNote")}>{t("trendTitle", { hero: heroName, role })}</PanelTitle>
      <table className="w-full font-body text-sm">
        <thead>
          <tr className="text-left">
            {[t("colFaixa"), tm("colMatches"), tm("colAdjusted"), tm("colPick"), tm("colGrade"), tm("colTrend")].map((label) => (
              <th key={label} scope="col" className={TH}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.faixa} className={cn("border-t border-border-subtle/60", r.faixa === data.faixa && "bg-gold/5")}>
              <td className="px-2 py-2">
                <span className="font-body text-sm font-semibold text-text-display">{labels[r.faixa]}</span>
                <span className="block text-[0.7rem] text-text-faded">
                  {t("range", { start: formatMetaDay(r.period.start, locale), end: formatMetaDay(r.period.end, locale) })}
                </span>
              </td>
              <td className="px-2 py-2 tabular-nums text-gold">{fmtNum(r.matches, locale)}</td>
              <td className="px-2 py-2 tabular-nums font-semibold text-text-display">{r.adjustedWinRate === null ? "-" : fmtPct(r.adjustedWinRate, locale)}</td>
              <td className="px-2 py-2 tabular-nums text-gold">{fmtPct(r.pick, locale)}</td>
              <td className="px-2 py-2">
                {r.letter && r.score !== null ? (
                  <span className="flex items-center gap-2">
                    <LetterBadge letter={r.letter} size="sm" />
                    <span className="tabular-nums text-text-muted">{fmtNum(r.score, locale, 1)}</span>
                  </span>
                ) : (
                  "-"
                )}
              </td>
              <td className="w-[30%] px-2 py-2">
                <Sparkline values={r.trend} changeIndex={null} height={24} fluid className="max-w-[22rem]" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
