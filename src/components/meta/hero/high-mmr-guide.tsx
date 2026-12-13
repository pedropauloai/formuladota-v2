import { canReadReplay3DAssets } from "@/lib/dota/replay-3d/access";
import { TinkerStage } from "./hero-stage";
import { showHeroStage } from "./hero-stage-policy";
import { minhasPartidasOn } from "@/lib/analise/flag";
import Image from "next/image";
import { Fragment, type ReactNode } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel, plate } from "@/components/v2";
import { POSITION_ICON } from "@/lib/dota/hero-assets";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";
import { TinkerBlueprint } from "./tinker-blueprint";
import { heroById, type CatalogHero } from "@/lib/dota/hero-meta/url-state";
import type { loadHighMmrGuide } from "@/lib/dota/hero-meta/high-mmr-guide";
import { splitBuildPurchases } from "@/lib/dota/hero-meta/purchase-progression";
import type { HistoryMatch } from "@/lib/dota/hero-meta/high-mmr-build-data";
import { pageLocale, roleKey } from "../meta-header";
import { ItemIcon, PanelTitle } from "./hero-parts";
import { CompactTalentTree, InitialPurchases, SkillProgression } from "./high-mmr-build-visuals";

type Guide = Awaited<ReturnType<typeof loadHighMmrGuide>>;
const positions = ["1", "2", "3", "4", "5"] as const;

function MatchLink({ id, label }: { id: string; label: string }) {
  return (
    <a href={`https://stratz.com/matches/${encodeURIComponent(id)}`} target="_blank" rel="noopener noreferrer"
      className="inline-flex w-fit items-center gap-1.5 rounded-sm text-xs font-semibold text-gold hover:underline focus-visible:outline-2 focus-visible:outline-gold">
      {label} <ArrowUpRight size={14} aria-hidden />
    </a>
  );
}

function ObservedBuild({ build, heroId, en, recommendations }: {
  build:NonNullable<Guide["metaBuild"]>; heroId:number; en:boolean; recommendations:Guide["talents"];
}) {
  const sortedItems=[...build.items].sort((a,b)=>(a.time??Infinity)-(b.time??Infinity) || b.count-a.count);
  return (
    <div className="grid gap-4">
      {build.opening && <MatchBlock label={en ? "Starting items" : "Itens iniciais"}>
        <InitialPurchases ids={build.opening.ids} en={en}/>
      </MatchBlock>}
      {!!sortedItems.length && <MatchBlock label={en ? "Items from matches" : "Itens das partidas"}>
        <ul className="flex flex-wrap gap-2">
          {sortedItems.map(item=><li key={item.id} className="grid min-w-16 justify-items-center gap-1 rounded border border-border-subtle p-1.5">
            <ItemIcon id={item.id} />
            {item.time!==null && item.timed>=2 && <span title={en ? "Median purchase time" : "Tempo mediano de compra"} className="text-xs tabular-nums text-text-muted">{clock(item.time)}</span>}
          </li>)}
        </ul>
      </MatchBlock>}
      {!!build.skillPath.length && <MatchBlock label={en ? "Ability order from matches" : "Ordem de habilidades das partidas"}>
        <SkillProgression ids={build.skillPath} heroId={heroId} en={en} />
      </MatchBlock>}
      <SkillProgression ids={[]} heroId={heroId} en={en} fullTree recommendations={recommendations}/>
    </div>
  );
}
function clock(seconds: number): string {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function MatchBlock({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="mb-2 text-sm font-semibold text-text-display">{label}</p>
      {children}
    </div>
  );
}

function MatchRow({ match, hero, en, locale, number }: { match: HistoryMatch; hero: CatalogHero; en: boolean; locale: string; number: Intl.NumberFormat }) {
  const d = match.details;
  const { starting: start, progression } = splitBuildPurchases(d?.purchases ?? []);
  const empty = <span aria-label={en ? "Not recorded" : "Sem registro"} className="text-xs text-text-muted">—</span>;
  return (
    <li data-match-id={match.id} className="grid min-w-0 gap-4 rounded-lg border border-border-subtle bg-bg-deep/30 p-3 sm:gap-5 sm:p-5">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 border-b border-border-subtle pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold tabular-nums">
            <span className={match.win ? "text-emerald-400" : "text-rose-400"}>{match.win ? (en ? "Victory" : "Vitória") : (en ? "Defeat" : "Derrota")}</span>
            {d?.kda && <span title={en ? "Kills / Deaths / Assists" : "Abates / Mortes / Assistências"} className="text-text-display">{d?.kda.join(" / ")}</span>}
            {d?.duration && <span className="text-text-muted">{clock(d?.duration)}</span>}
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-text-muted">{number.format(match.mmr)} MMR · {labelDate(match.start, locale)}</p>
        </div>
        <MatchLink id={match.id} label={"#" + match.id} />
      </div>
      {!d ? <p className="self-center text-sm text-text-muted">
        {en ? "Build details not available yet." : "Build ainda não disponível."}
      </p> : <>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-6">
      <div className="grid content-start gap-4">
      <MatchBlock label="Draft">
        {d.draft ? (
          <div className="grid w-fit gap-1.5" aria-label="Draft">
            {([["Radiant",d.draft.radiant],["Dire",d.draft.dire]] as const).map(([side,ids])=>(
              <div key={side} role="group" aria-label={side} className={cn("flex gap-0.5 rounded-sm border-l-2 pl-1", side === "Radiant" ? "border-emerald-400/70" : "border-rose-400/70")}>
                {ids.map(id=>{
                  const pick = heroById(id);
                  return pick ? <Image key={id} {...dicaHeroi(id)} src={pick.image_full} alt={pick.name_en} width={40} height={24}
                    unoptimized className={cn("h-6 w-10 rounded-[2px] object-cover", id===hero.id && "ring-1 ring-gold")} /> : null;
                })}
              </div>
            ))}
          </div>
        ) : empty}
      </MatchBlock>
      <MatchBlock label={en ? "Starting items" : "Itens iniciais"}>
        <InitialPurchases ids={start.map(p=>p.itemId)} en={en} />
      </MatchBlock>
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <MatchBlock label={en ? "Purchase timeline" : "Progressão de itens"}>
          {progression.length ? <ol aria-label={en ? "Purchase timeline" : "Progressão de itens"} className="flex flex-wrap gap-x-1.5 gap-y-2">
            {progression.map(({itemId,minute,second},i)=><li key={i} className="grid justify-items-center gap-0.5">
              <ItemIcon id={itemId} size="md" />
              <span className="text-xs leading-none tabular-nums text-text-muted">{second === undefined ? minute+"′" : clock(second)}</span>
              </li>)}
          </ol> : empty}
        </MatchBlock>
        {(d.items.length > 0 || d.neutral) && <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[10px] uppercase tracking-wide text-text-muted">{en ? "Final" : "Inventário final"}</span>
          {d.items.map((id,i)=><ItemIcon key={i} id={id} size="xs" />)}
          {d.neutral && <span className="ml-0.5 border-l border-white/20 pl-1"><ItemIcon id={d.neutral} size="xs" /></span>}
        </div>}
      </div>
      <div className="grid min-w-0 gap-3 lg:col-span-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <MatchBlock label={en ? "Skill order" : "Ordem das habilidades"}>
          {d.skills.length ? <SkillProgression ids={d.skills} heroId={hero.id} en={en} /> : empty}
        </MatchBlock>
        <CompactTalentTree ids={d.skills} heroId={hero.id} en={en} />
      </div>
      </div>
      </>}
    </li>
  );
}

function HistoryPager({ data, slug, en, format }: { data: Guide; slug: string; en: boolean; format: Intl.NumberFormat }) {
  const { page, pages, matches, verifiedCount: total } = data;
  const start = (page-1)*20+1;
  const end = start+matches.length-1;
  const href = (p: number) => "/meta/"+slug+"?position="+data.position+(p===1?"":"&pagina="+p)+"#partidas";
  const control = "inline-flex min-h-9 min-w-9 items-center justify-center rounded border border-white/10 px-2 text-xs font-semibold text-text-display hover:border-gold/60 focus-visible:outline-2 focus-visible:outline-gold";
  const pageNumbers = [...new Set([1,page-1,page,page+1,pages].filter(p=>p>=1&&p<=pages))].sort((a,b)=>a-b);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-3 py-3 sm:px-4">
      <p className="text-xs tabular-nums text-text-muted">{en ? "Showing" : "Mostrando"} {format.format(start)}–{format.format(end)} {en ? "of" : "de"} {format.format(total)}</p>
      {pages>1 && <nav aria-label={en?"Match history pages":"Paginação das partidas"} className="flex flex-wrap items-center gap-1">
        {page>1 && <Link className={control} aria-label={en?"Previous page":"Página anterior"} href={href(page-1)}><ChevronLeft size={15} aria-hidden /></Link>}
        {pageNumbers.map((p,i)=><Fragment key={p}>
          {i>0 && p-(pageNumbers[i-1]??p)>1 && <span className="px-1 text-text-muted" aria-hidden>…</span>}
          {p===page?<span aria-current="page" className={cn(control,"border-gold/60 text-gold")}>{p}</span>
            :<Link aria-label={(en?"Page ":"Página ")+p} className={control} href={href(p)}>{p}</Link>}
        </Fragment>)}
        {page<pages && <Link className={control} aria-label={en?"Next page":"Próxima página"} href={href(page+1)}><ChevronRight size={15} aria-hidden /></Link>}
      </nav>}
    </div>
  );
}

function labelDate(timestamp: number | string, locale: string): string {
  const date = new Date(typeof timestamp === "number" && timestamp < 10_000_000_000 ? timestamp * 1000 : timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(date);
}

export async function HighMmrGuide({ hero, data, slug }: { hero: CatalogHero; data: Guide; slug: string }) {
  const [tm, t, tb, locale, partidasOn] = await Promise.all([
    getTranslations("meta"), getTranslations("metaHero"), getTranslations("battlepass"), pageLocale(), minhasPartidasOn().catch(() => false),
  ]);
  const en = locale.startsWith("en");
  const stageOn = showHeroStage(hero.id,hero.id===34 && await canReadReplay3DAssets());
  const blueprint=tinkerBlueprint(hero.id,data.position,data.patch);
  const number = new Intl.NumberFormat(locale);
  const count = data.verifiedCount;
  const confirmed = en ? `${number.format(count)} verified in this role` : `${number.format(count)} ${count === 1 ? "partida confirmada" : "partidas confirmadas"} na função`;
  const { matches } = data;
  const buildTab = <a href="#build" className={cn(plate({ kind: "tab", small: true }), "min-h-9 px-3 text-base text-gold")}>{t("tabBuild")}</a>;
  const matchesTab = <a href="#partidas" className={cn(plate({ kind: "tab", small: true }), "min-h-9 px-3 text-base")}>{t("tabMatches")}</a>;
  const report = partidasOn && (
    <Link href="/minhas-partidas" prefetch={false}
      className={cn(plate({ kind: "ghost", small: true }), "min-h-9 gap-1 px-3 text-sm")}>
      {tb("freeReportCta")}<ArrowUpRight size={14} aria-hidden/>
    </Link>
  );
  const refreshed = data.updatedAt ? labelDate(data.updatedAt, locale) : "";

  return (
    <>
      <header className="flex min-w-0 flex-col gap-3">
        <Link href="/meta" className="inline-flex w-fit items-center gap-1 text-xs font-semibold uppercase tracking-wide text-text-faded hover:text-text-display">
          <ChevronLeft size={14} aria-hidden /> {t("back")}
        </Link>
        <div className={cn(panel("neutral"), "grid min-w-0 gap-4 p-3 sm:p-4")}>
          <div className={cn("min-w-0", stageOn ? "grid items-stretch gap-3 md:grid-cols-[minmax(14rem,0.8fr)_minmax(0,1.4fr)] md:gap-5" : "flex items-center gap-3 sm:gap-5")}>
            {!stageOn && <Image src={hero.image_full} alt="" width={224} height={126} unoptimized priority
              className="aspect-video h-auto w-[94px] shrink-0 rounded-sm object-cover ring-1 ring-white/10 sm:w-40" />}
            <div className={cn("min-w-0",stageOn && "md:grid md:content-center md:gap-4 lg:px-4")}>
              <div className={cn(stageOn && "md:border-l-2 md:border-brand-primary/70 md:pl-4")}>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gold">{data.patch ? `Patch ${data.patch} · ` : ""}7.000+ MMR</p>
              <h1 {...dicaHeroi(hero.id)} className={cn("break-words font-display-condensed text-3xl uppercase leading-none text-text-display sm:text-5xl",stageOn && "text-4xl lg:text-6xl")}>{hero.name_en}</h1>
              <p className="mt-1.5 text-xs text-text-muted sm:text-sm">{confirmed}</p>
              </div>
              {stageOn && blueprint&&<div className="hidden items-center gap-2.5 md:flex md:pl-4" aria-label={en?"First purchases":"Primeiras compras"}>
                <span className="font-display-condensed text-xs font-semibold uppercase tracking-wide text-text-muted">{en?"First purchases":"Primeiras compras"}</span>
                {[blueprint.first,...blueprint.core].map((id,i)=><span key={id} className="flex items-center gap-1.5">
                  {i>0&&<ArrowUpRight size={12} aria-hidden className="rotate-45 text-text-muted"/>}<ItemIcon id={id} size="sm"/>
                </span>)}
              </div>}
              {stageOn&&<nav aria-label={en?"Hero guide sections":"Seções da ficha"} className="hidden flex-wrap items-center gap-2 md:flex md:pl-4">{buildTab}{matchesTab}{report}</nav>}
            </div>
            {stageOn && <TinkerStage poster={hero.image_full} en={en}/>}
          </div>
          <nav aria-label={tm("filterRole")} className="flex flex-wrap gap-1.5">
            {positions.map((position) => {
              const active = Number(position) === data.position;
              const n = data.counts[Number(position) - 1] ?? 0;
              return (
                <Link key={position} href={`/meta/${slug}?position=${position}`} aria-current={active ? "page" : undefined}
                  className={cn(plate({ kind: "tab", small: true }), "min-h-10 gap-1.5 px-2 text-sm sm:px-3 sm:text-base", active && "border-gold/70 text-gold")}>
                  <Image src={POSITION_ICON[position]} alt="" width={18} height={18} className="size-[18px] object-contain" aria-hidden />
                  <span>{tm(roleKey(position))}</span>
                  <span className="font-body text-xs normal-case tracking-normal text-text-muted tabular-nums">{number.format(n)}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <nav aria-label={en ? "Hero guide sections" : "Seções da ficha"} className={cn("flex flex-wrap gap-2",stageOn && "md:hidden")}>
        {buildTab}{matchesTab}{report&&<span className="sm:ml-auto">{report}</span>}
      </nav>

      <section id="build" className={cn(panel("neutral"), "min-w-0 scroll-mt-20")}>
        <PanelTitle>{en ? "Suggested build" : "Build sugerida"}</PanelTitle>
        <div className="grid gap-4 p-3 sm:p-4">
          {blueprint
            ? <TinkerBlueprint build={blueprint} en={en}/>
            : data.metaBuild
              ? <ObservedBuild build={data.metaBuild} heroId={hero.id} en={en} recommendations={data.talents} />
              : <SkillProgression ids={[]} heroId={hero.id} en={en} fullTree recommendations={data.talents} />}
        </div>
      </section>

      <section id="partidas" className={cn(panel("neutral"), "min-w-0 scroll-mt-20")}>
        <PanelTitle aside={en ? `${number.format(data.detailed)} of ${number.format(count)} with build details` : `${number.format(data.detailed)} de ${number.format(count)} com detalhes da build`}>{t("tabMatches")}</PanelTitle>
        {matches.length ? (

          <>
            <ul role="list" className="grid gap-3 px-3 py-3 sm:gap-4 sm:px-4">
              {matches.map(match=><MatchRow key={match.id} match={match} hero={hero} en={en} locale={locale} number={number} />)}
            </ul>
            <HistoryPager data={data} slug={slug} en={en} format={number} />
          </>
        ) : (
          <p className="p-3 text-sm text-text-muted sm:p-4">{en ? "No confirmed matches in this role yet." : "Ainda não temos partidas confirmadas nessa função."}</p>
        )}
      </section>
      <footer className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
        <Clock3 size={14} aria-hidden />
        {en ? "MMR is the lobby average. Match details: STRATZ." : "O MMR é a média do lobby. Detalhes das partidas: STRATZ."}
        {refreshed && <span>{en ? "Updated" : "Atualizado"}: {refreshed}</span>}
      </footer>
    </>
  );
}
