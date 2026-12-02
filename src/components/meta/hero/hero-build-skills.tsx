// Habilidades e talentos da build. A sequência dos 10 primeiros pontos vem das vitórias recentes do topo, na
// grade do guia do cliente (uma linha por habilidade, o quadrado marcado no nível em que ela subiu); o primeiro
// ponto e o nível em que maximiza vêm da faixa escolhida. Os talentos seguem a árvore do cliente, do 25 ao 10.

import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import type { AbilityLevelStat, HeroBuild, TalentStat } from "@/lib/dota/hero-meta/assemble";
import type { SkillSequence } from "@/lib/dota/hero-meta/recent";
import { fmtPct, toneClass } from "../meta-parts";
import { pageLocale } from "../meta-header";
import { getAbilityById } from "@/lib/queries/abilities";
import { dicaTalento } from "@/lib/dota/dicas/alvo";
import { AbilityIcon, PanelTitle, talentText } from "./hero-parts";

type T = Awaited<ReturnType<typeof getTranslations<"metaHero">>>;

function SequenceGrid({ heroId, seq, t }: { heroId: number; seq: SkillSequence; t: T }) {
  const rows = [...new Set(seq.skills)];
  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap items-baseline gap-x-2 font-body text-xs text-text-faded">
        <span className="font-semibold uppercase tracking-[0.08em] text-text-muted">{t("skillsSequence")}</span>
        {t("skillsSequenceNote", { count: seq.count, total: seq.total })}
      </p>
      <table className="w-full border-separate border-spacing-1 font-body text-[0.7rem] tabular-nums">
        <thead>
          <tr>
            <th scope="col" className="w-9">
              <span className="sr-only">{t("skillsTitle")}</span>
            </th>
            {seq.skills.map((_, i) => (
              <th key={i} scope="col" className="font-semibold text-text-faded">
                {i + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((abilityId) => (
            <tr key={abilityId}>
              <th scope="row" className="pr-1">
                <AbilityIcon heroId={heroId} id={abilityId} size={28} talentLabel={t("talent")} />
              </th>
              {seq.skills.map((id, i) => (
                <td key={i} className={cn("h-7 rounded-sm text-center", id === abilityId ? "bg-gold/85 font-bold text-bg-deep" : "bg-bg-deep/60")}>
                  {id === abilityId ? i + 1 : ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LevelChips({ heroId, title, items, t }: { heroId: number; title: string; items: AbilityLevelStat[]; t: T }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="w-28 shrink-0 font-body text-xs font-semibold uppercase tracking-[0.08em] text-text-muted">{title}</span>
      {items.map((a) => (
        <span key={a.abilityId} className="flex items-center gap-1.5">
          <AbilityIcon heroId={heroId} id={a.abilityId} size={28} />
          <span className="font-display-condensed text-lg leading-none tabular-nums text-gold">{t("level", { level: a.level })}</span>
        </span>
      ))}
    </div>
  );
}

export async function SkillsPanel({ heroId, build, skills }: { heroId: number; build: HeroBuild; skills: SkillSequence | null }) {
  const t = await getTranslations("metaHero");
  return (
    <section className={cn(panel("neutral"), "flex flex-col")}>
      <PanelTitle>{t("skillsTitle")}</PanelTitle>
      <div className="flex flex-col gap-4 px-3 py-3">
        {skills && <SequenceGrid heroId={heroId} seq={skills} t={t} />}
        <LevelChips heroId={heroId} title={t("skillsFirst")} items={build.firstPoint} t={t} />
        <LevelChips heroId={heroId} title={t("skillsMax")} items={build.maxOrder} t={t} />
      </div>
    </section>
  );
}

function TalentCell({ heroId, talent, side, mean, t, locale }: { heroId: number; talent: TalentStat | undefined; side: "left" | "right"; mean: number; t: T; locale: string }) {
  if (!talent) return <div />;
  const text = talentText(heroId, talent.id);
  return (
    <div
      {...dicaTalento(heroId, getAbilityById(talent.id)?.name)}
      className={cn(
        "flex min-w-0 flex-col justify-center gap-1 rounded-sm border px-3 py-2",
        side === "left" ? "items-end text-right" : "items-start text-left",
        talent.top ? "border-gold/60 bg-gold/10" : "border-border-subtle bg-bg-deep/40"
      )}
    >
      <span className={cn("font-body text-[0.8rem] leading-snug", talent.top ? "text-text-display" : "text-text-muted")}>{text ?? t("talent")}</span>
      <span className="flex flex-wrap items-center gap-x-2 font-body text-[0.7rem] tabular-nums text-text-faded">
        {talent.share === null ? t("talentNoData") : t("talentPick", { value: fmtPct(talent.share * 100, locale, 0) })}
        {talent.winRate !== null && <span className={cn("font-semibold", toneClass(talent.winRate, mean))}>{fmtPct(talent.winRate, locale)}</span>}
        {talent.top && <span className="font-semibold uppercase tracking-[0.08em] text-gold">{t("talentTop")}</span>}
      </span>
    </div>
  );
}

export async function TalentsPanel({ heroId, build }: { heroId: number; build: HeroBuild }) {
  const [t, locale] = await Promise.all([getTranslations("metaHero"), pageLocale()]);
  const mean = build.matches > 0 ? (build.wins / build.matches) * 100 : 50;
  return (
    <section className={cn(panel("neutral"), "flex flex-col")}>
      <PanelTitle>{t("talentsTitle")}</PanelTitle>
      <div className="flex flex-col gap-1.5 px-3 py-3">
        {[...build.talents].reverse().map((lvl) => (
          <div key={lvl.level} className="grid grid-cols-[minmax(0,1fr)_2.75rem_minmax(0,1fr)] items-stretch gap-1.5">
            <TalentCell heroId={heroId} talent={lvl.talents[0]} side="left" mean={mean} t={t} locale={locale} />
            <span className="flex items-center justify-center rounded-sm border border-gold/40 bg-bg-deep font-display-condensed text-2xl leading-none text-gold">
              {lvl.level}
            </span>
            <TalentCell heroId={heroId} talent={lvl.talents[1]} side="right" mean={mean} t={t} locale={locale} />
          </div>
        ))}
      </div>
    </section>
  );
}
