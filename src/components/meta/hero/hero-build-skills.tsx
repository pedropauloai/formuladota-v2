// Habilidades e talentos da build. Na build do topo, a ordem dos 10 primeiros pontos das partidas do topo, a mais
// jogada e a que mais vence, uma linha cada (iguais, vira uma linha só); em qualquer build, o primeiro ponto e o
// nível em que maximiza da faixa. Os talentos seguem a árvore do cliente, do 25 ao 10.

import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import type { AbilityLevelStat, HeroBuild, TalentStat } from "@/lib/dota/hero-meta/assemble";
import type { SkillOrder, SkillOrders } from "@/lib/dota/hero-meta/top";
import { fmtPct, toneClass } from "../meta-parts";
import { pageLocale } from "../meta-header";
import { getAbilityById } from "@/lib/queries/abilities";
import { dicaTalento } from "@/lib/dota/dicas/alvo";
import { AbilityIcon, PanelTitle, talentText } from "./hero-parts";

type T = Awaited<ReturnType<typeof getTranslations<"metaHero">>>;

const sameSkills = (a: SkillOrder, b: SkillOrder) => a.skills.join(",") === b.skills.join(",");

function OrderRow({ heroId, label, note, order, t }: { heroId: number; label: string; note: string; order: SkillOrder; t: T }) {
  return (
    <div className="flex flex-col gap-1.5" data-ordem-habilidades={label}>
      <span className="flex flex-wrap items-baseline gap-x-2 font-body text-xs">
        <span className="font-semibold uppercase tracking-[0.08em] text-text-muted">{label}</span>
        <span className="tabular-nums text-text-faded">{note}</span>
      </span>
      <ol className="flex flex-wrap gap-1">
        {order.skills.map((id, i) => (
          <li key={i} className="flex flex-col items-center gap-0.5">
            <AbilityIcon heroId={heroId} id={id} size={30} talentLabel={t("talent")} />
            <span className="font-body text-[0.65rem] tabular-nums text-text-faded">{i + 1}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Orders({ heroId, orders, t }: { heroId: number; orders: SkillOrders; t: T }) {
  const { played, wins, total } = orders;
  if (!played) return null;
  const playedNote = t("orderPlayedNote", { count: played.matches, total });
  if (wins && sameSkills(played, wins)) return <OrderRow heroId={heroId} label={t("orderBoth")} note={playedNote} order={played} t={t} />;
  return (
    <>
      <OrderRow heroId={heroId} label={t("orderPlayed")} note={playedNote} order={played} t={t} />
      {wins && <OrderRow heroId={heroId} label={t("orderWins")} note={t("orderWinsNote", { wins: wins.wins, count: wins.matches })} order={wins} t={t} />}
    </>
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

export async function SkillsPanel({ heroId, build, orders }: { heroId: number; build: HeroBuild; orders?: SkillOrders | null }) {
  const t = await getTranslations("metaHero");
  return (
    <section className={cn(panel("neutral"), "flex flex-col")}>
      <PanelTitle>{t("skillsTitle")}</PanelTitle>
      <div className="flex flex-col gap-4 px-3 py-3">
        {orders && <Orders heroId={heroId} orders={orders} t={t} />}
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
