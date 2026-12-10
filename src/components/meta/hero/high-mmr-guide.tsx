import Image from "next/image";
import { Fragment, type ReactNode } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel, plate } from "@/components/v2";
import { POSITION_ICON } from "@/lib/dota/hero-assets";
import { getItemById } from "@/lib/queries/items";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import { heroById, type CatalogHero } from "@/lib/dota/hero-meta/url-state";
import type { HighMmrGuideMatch, loadHighMmrGuide } from "@/lib/dota/hero-meta/high-mmr-guide";
import type { HistoryMatch } from "@/lib/dota/hero-meta/high-mmr-build-data";
import { pageLocale, roleKey } from "../meta-header";
import { AbilityIcon, ItemIcon, PanelTitle } from "./hero-parts";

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

function Progression({ match, heroId, en }: { match: HighMmrGuideMatch; heroId: number; en: boolean }) {
  const buys = [...match.purchases].sort((a, b) => a.minute - b.minute);
  const starters = buys.filter((buy) => (buy.second ?? buy.minute) <= 0);
  const later = buys.filter((buy) => (buy.second ?? buy.minute) > 0);
  return (
    <div className="grid gap-4">
      <section>
        <h3 className="mb-2 text-sm font-semibold text-text-display">{en ? "Skill order" : "Ordem das habilidades"}</h3>
        {match.skills.length ? (
          <ol className="flex flex-wrap gap-x-2 gap-y-2" aria-label={en ? "Skill points in order" : "Pontos de habilidade em ordem"}>
            {match.skills.map((id, i) => (
              <li key={i} className="grid justify-items-center gap-0.5">
                <AbilityIcon heroId={heroId} id={id} size={30} talentLabel={en ? "Talent" : "Talento"} />
                <span className="text-[10px] tabular-nums text-text-muted">{i + 1}</span>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-text-muted">{en ? "No skill order was recorded for this match." : "Sem ordem de habilidades registrada nessa partida."}</p>}
      </section>
      {starters.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-text-display">{en ? "Starting items" : "Itens iniciais"}</h3>
          <div className="flex flex-wrap gap-2">{starters.map(({ itemId }, i) => <ItemIcon key={i} id={itemId} />)}</div>
        </section>
      )}
      <section>
        <h3 className="mb-2 text-sm font-semibold text-text-display">{en ? "Purchase timeline" : "Progressão de itens"}</h3>
        {later.length ? (
          <ol className="flex flex-wrap gap-x-3 gap-y-2.5">
            {later.map(({ itemId, minute, second }, i) => (
              <li key={i} className="grid justify-items-center gap-1">
                <ItemIcon id={itemId} />
                <span title={getItemById(itemId)?.dname} className="text-[11px] tabular-nums leading-none text-text-muted">{second === undefined ? minute + " min" : clock(second)}</span>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-text-muted">{en ? "No mid-match purchases were recorded." : "Sem compras durante a partida registradas."}</p>}
      </section>
    </div>
  );
}


const matchColumns = "grid min-w-0 gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,0.85fr)_minmax(0,0.8fr)_minmax(0,2.6fr)_minmax(0,1.45fr)] lg:gap-4";

function clock(seconds: number): string {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function MatchBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-muted lg:sr-only">{label}</p>
      {children}
    </div>
  );
}

function MatchRow({ match, hero, en, locale, number }: { match: HistoryMatch; hero: CatalogHero; en: boolean; locale: string; number: Intl.NumberFormat }) {
  const d = match.details;
  const ordered = [...(d?.purchases ?? [])].sort((a,b)=>(a.second ?? 60*a.minute)-(b.second ?? 60*b.minute));
  const isStarting = (p: HighMmrGuideMatch["purchases"][number]) => (p.second ?? p.minute) <= 0;
  const start = ordered.filter(isStarting), progression = ordered.filter(p => !isStarting(p));
  const empty = <span aria-label={en ? "Not recorded" : "Sem registro"} className="text-xs text-text-muted">—</span>;
  return (
    <li data-match-id={match.id} className={cn(matchColumns, "px-3 py-3.5 odd:bg-white/[0.02] sm:px-4 lg:items-start")}>
      <div className="flex min-w-0 justify-between gap-2 lg:grid lg:gap-1.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold tabular-nums">
            <span className={match.win ? "text-emerald-400" : "text-rose-400"}>{match.win ? (en ? "Victory" : "Vitória") : (en ? "Defeat" : "Derrota")}</span>
            {d?.kda && <span title={en ? "Kills / Deaths / Assists" : "Abates / Mortes / Assistências"} className="text-text-display">{d?.kda.join(" / ")}</span>}
            {d?.duration && <span className="text-text-muted">{clock(d?.duration)}</span>}
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-text-muted">{number.format(match.mmr)} MMR · {labelDate(match.start, locale)}</p>
        </div>
        <MatchLink id={match.id} label={"#" + match.id} />
      </div>
      {!d ? <p className="self-center text-xs text-text-muted lg:col-span-4">
        {en ? "Build details not available yet." : "Build ainda não disponível."}
      </p> : <>
      <MatchBlock label="Draft">
        {d.draft ? (
          <div className="grid w-fit gap-1.5" aria-label="Draft">
            {([["Radiant",d.draft.radiant],["Dire",d.draft.dire]] as const).map(([side,ids])=>(
              <div key={side} role="group" aria-label={side} className={cn("flex gap-0.5 rounded-sm border-l-2 pl-1", side === "Radiant" ? "border-emerald-400/70" : "border-rose-400/70")}>
                {ids.map(id=>{
                  const pick = heroById(id);
                  return pick ? <Image key={id} {...dicaHeroi(id)} src={pick.image_full} alt={pick.name_en} width={26} height={16}
                    unoptimized className={cn("h-4 w-[22px] rounded-[2px] object-cover", id===hero.id && "ring-1 ring-gold")} /> : null;
                })}
              </div>
            ))}
          </div>
        ) : empty}
      </MatchBlock>
      <MatchBlock label={en ? "Starting items" : "Itens iniciais"}>
        {start.length ? <div className="flex flex-wrap gap-1">{start.map(({itemId},i)=><ItemIcon key={i} id={itemId} size="xs" />)}</div> : empty}
      </MatchBlock>
      <div className="grid min-w-0 gap-2">
        <MatchBlock label={en ? "Purchase timeline" : "Progressão de itens"}>
          {progression.length ? <ol aria-label={en ? "Purchase timeline" : "Progressão de itens"} className="flex flex-wrap gap-x-1.5 gap-y-2">
            {progression.map(({itemId,minute,second},i)=><li key={i} className="grid justify-items-center gap-0.5">
              <ItemIcon id={itemId} size="sm" />
              <span className="text-[10px] leading-none tabular-nums text-text-muted">{second === undefined ? minute+"′" : clock(second)}</span>
              </li>)}
          </ol> : empty}
        </MatchBlock>
        {(d.items.length > 0 || d.neutral) && <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[10px] uppercase tracking-wide text-text-muted">{en ? "Final" : "Inventário final"}</span>
          {d.items.map((id,i)=><ItemIcon key={i} id={id} size="xs" />)}
          {d.neutral && <span className="ml-0.5 border-l border-white/20 pl-1"><ItemIcon id={d.neutral} size="xs" /></span>}
        </div>}
      </div>
      <MatchBlock label={en ? "Skill order" : "Ordem das habilidades"}>
        {d.skills.length ? <ol aria-label={en ? "Skill order" : "Ordem das habilidades"} className="flex flex-wrap gap-1">
          {d.skills.map((id,i)=><li key={i} className="grid justify-items-center gap-0.5">
            <AbilityIcon heroId={hero.id} id={id} size={20} talentLabel={en ? "Talent" : "Talento"} />
            <span className="text-[9px] leading-none tabular-nums text-text-muted">{i+1}</span>
            </li>)}
        </ol> : empty}
      </MatchBlock>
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
  const [tm, t, locale] = await Promise.all([getTranslations("meta"), getTranslations("metaHero"), pageLocale()]);
  const en = locale.startsWith("en");
  const number = new Intl.NumberFormat(locale);
  const count = data.verifiedCount;
  const confirmed = en ? `${number.format(count)} verified in this role` : `${number.format(count)} ${count === 1 ? "partida confirmada" : "partidas confirmadas"} na função`;
  const { matches } = data;
  const example = data.example?.details ? {...data.example,...data.example.details} : null;
  const refreshed = data.updatedAt ? labelDate(data.updatedAt, locale) : "";

  return (
    <>
      <header className="flex min-w-0 flex-col gap-3">
        <Link href="/meta" className="inline-flex w-fit items-center gap-1 text-xs font-semibold uppercase tracking-wide text-text-faded hover:text-text-display">
          <ChevronLeft size={14} aria-hidden /> {t("back")}
        </Link>
        <div className={cn(panel("neutral"), "grid min-w-0 gap-4 p-3 sm:p-4")}>
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <Image src={hero.image_full} alt="" width={224} height={126} unoptimized priority
              className="aspect-video h-auto w-[94px] shrink-0 rounded-sm object-cover ring-1 ring-white/10 sm:w-40" />
            <div className="min-w-0">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gold">{data.patch ? `Patch ${data.patch} · ` : ""}7.000+ MMR</p>
              <h1 {...dicaHeroi(hero.id)} className="break-words font-display-condensed text-3xl uppercase leading-none text-text-display sm:text-5xl">{hero.name_en}</h1>
              <p className="mt-1.5 text-xs text-text-muted sm:text-sm">{confirmed}</p>
            </div>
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

      <nav aria-label={en ? "Hero guide sections" : "Seções da ficha"} className="flex flex-wrap gap-2">
        <a href="#build" className={cn(plate({ kind: "tab", small: true }), "min-h-9 px-3 text-base text-gold")}>{t("tabBuild")}</a>
        <a href="#partidas" className={cn(plate({ kind: "tab", small: true }), "min-h-9 px-3 text-base")}>{t("tabMatches")}</a>
      </nav>

      <section id="build" className={cn(panel("neutral"), "min-w-0 scroll-mt-20")}>
        <PanelTitle aside={example ? (en ? "Real match example, not a recommendation" : "Exemplo de partida real, não uma recomendação") : undefined}>{t("tabBuild")}</PanelTitle>
        <div className="grid gap-4 p-3 sm:p-4">
          {example ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-xs text-text-muted">{number.format(example.mmr)} MMR · {en ? "lobby average" : "média do lobby"} · {labelDate(example.start, locale)}</p>
                <MatchLink id={example.id} label={en ? "View match on STRATZ" : "Ver partida no STRATZ"} />
              </div>
              <Progression match={example} heroId={hero.id} en={en} />
            </>
          ) : (
            <p className="text-sm text-text-muted">
              {count > 0
                ? (en ? "We have verified matches, but their skill and purchase progression is not available yet." : "Já temos partidas confirmadas, mas ainda não temos a progressão de habilidades e compras.")
                : (en ? "No verified 7,000+ MMR matches for this role in the current patch." : "Ainda não há partidas confirmadas de 7.000+ MMR nessa função no patch atual.")}
            </p>
          )}
        </div>
      </section>

      <section id="partidas" className={cn(panel("neutral"), "min-w-0 scroll-mt-20")}>
        <PanelTitle aside={en ? `${number.format(data.detailed)} of ${number.format(count)} with build details` : `${number.format(data.detailed)} de ${number.format(count)} com detalhes da build`}>{t("tabMatches")}</PanelTitle>
        {matches.length ? (

          <>
            <div aria-hidden="true" className={cn(matchColumns, "hidden border-b border-border-subtle px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted lg:grid")}>
              <span>{en ? "Match / KDA" : "Partida / KDA"}</span><span>Draft</span>
              <span>{en ? "Starting items" : "Itens iniciais"}</span>
              <span>{en ? "Purchase timeline" : "Progressão de itens"}</span>
              <span>{en ? "Skill order" : "Ordem das habilidades"}</span>
            </div>
            <ul role="list" className="divide-y divide-border-subtle">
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
