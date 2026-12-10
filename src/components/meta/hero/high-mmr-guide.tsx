import Image from "next/image";
import { ArrowUpRight, ChevronDown, ChevronLeft, Clock3 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel, plate } from "@/components/v2";
import { POSITION_ICON } from "@/lib/dota/hero-assets";
import { getItemById } from "@/lib/queries/items";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import type { CatalogHero } from "@/lib/dota/hero-meta/url-state";
import type { HighMmrGuideMatch, loadHighMmrGuide } from "@/lib/dota/hero-meta/high-mmr-guide";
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
  const starters = buys.filter((buy) => buy.minute <= 0);
  const later = buys.filter((buy) => buy.minute > 0);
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
            {later.map(({ itemId, minute }, i) => (
              <li key={i} className="grid justify-items-center gap-1">
                <ItemIcon id={itemId} />
                <span title={getItemById(itemId)?.dname} className="text-[11px] tabular-nums leading-none text-text-muted">{minute} min</span>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-text-muted">{en ? "No mid-match purchases were recorded." : "Sem compras durante a partida registradas."}</p>}
      </section>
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
  const matches = [...data.matches].sort((a, b) => b.start - a.start);
  // A build inicial vem de uma partida real completa, nunca da combinação de várias partidas.
  const example = matches.find((m) => m.skills.length && m.purchases.length) ?? matches.find((m) => m.skills.length || m.purchases.length);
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
        <PanelTitle aside={en ? `${matches.length} with details` : `${matches.length} com detalhes`}>{t("tabMatches")}</PanelTitle>
        {matches.length ? (
          <div className="divide-y divide-border-subtle">
            {matches.map((m) => (
              <details key={m.id} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 hover:bg-white/5 sm:px-4 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-text-display">{number.format(m.mmr)} MMR · <span className={m.win ? "text-gold" : "text-text-muted"}>{m.win ? (en ? "Victory" : "Vitória") : (en ? "Defeat" : "Derrota")}</span></span>
                    <span className="block text-xs text-text-muted">{labelDate(m.start, locale)} · #{m.id}</span>
                  </span>
                  <ChevronDown className="shrink-0 text-text-muted transition-transform group-open:rotate-180" size={17} aria-hidden />
                </summary>
                <div className="grid gap-4 px-3 pb-4 sm:px-4">
                  {m.items.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-semibold text-text-muted">{en ? "Final inventory" : "Inventário final"}</p>
                      <div className="flex flex-wrap gap-2">{m.items.map((item, i) => <ItemIcon key={i} id={item} size="sm" />)}</div>
                    </div>
                  )}
                  <Progression match={m} heroId={hero.id} en={en} />
                  <MatchLink id={m.id} label={en ? "View match on STRATZ" : "Ver partida no STRATZ"} />
                </div>
              </details>
            ))}
          </div>
        ) : (
          <p className="p-3 text-sm text-text-muted sm:p-4">{en ? "No detailed matches to display in this role yet." : "Ainda não temos partidas com detalhes para exibir nessa função."}</p>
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
