// O Relatório FORMULADOTA de uma partida (nome decidido pelo PPA em 02/12/2026; antes, Relatório do PPA): o cabeçalho com herói, resultado e números, os erros que mais custaram (com o
// minuto e o custo), os acertos, a tarefa para a próxima partida e todas as constatações. Só desenha: o relatório vem
// pronto e validado do servidor.

import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Panel, plate, textLink } from "@/components/v2";
import { dicaEstatistica } from "@/lib/dota/dicas/alvo";
import { partyMatchHref } from "@/lib/dota/match-href";
import { heroById, heroHref, heroSlug } from "@/lib/dota/hero-meta/url-state";
import { compararComBenchmark, STATS_BENCHMARK, type ComparativoBenchmark } from "@/lib/analise/benchmark-immortal";
import { NOME_DA_ESTATISTICA, relogio } from "@/lib/analise/relatorio/textos";
import type { Constatacao, RelatorioPartida } from "@/lib/analise/relatorio/tipos";
import type { StudyLink } from "@/lib/analise/study";
import { replayUrl } from "@/lib/dota/timeline/replay-links";
import { RelatorioReplayButton } from "./replay-button";
import { HeroiRetrato, inteiro, nomeDoHeroiNa, notaTexto, TITULO_SECAO } from "./comum";

type T = Awaited<ReturnType<typeof getTranslations>>;

const ROTULO = "font-display text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-text-muted";

function Custo({ c, t, locale }: { c: Constatacao; t: T; locale: string }) {
  const atraso = typeof c.medida.atraso === "number" ? Math.abs(c.medida.atraso) : null;
  const texto =
    c.ouro !== null
      ? `${c.tipo === "erro" ? "-" : "+"}${t("custoOuro", { ouro: c.ouro.toLocaleString(locale) })}`
      : atraso !== null
        ? t("custoTempo", { min: atraso.toLocaleString(locale, { maximumFractionDigits: 1 }) })
        : null;
  return (
    <span className="flex shrink-0 flex-col items-end gap-0.5 text-right">
      {c.segundo !== null && <span className="font-body text-xs tabular-nums text-text-muted">{relogio(c.segundo)}</span>}
      {texto && <span className={cn("font-display text-sm font-bold tabular-nums", c.tipo === "erro" ? "text-brand-text" : "text-play-primary")}>{texto}</span>}
    </span>
  );
}

function Item({ c, t, locale, study, heroiNome }: { c: Constatacao; t: T; locale: string; study?: StudyLink | null; heroiNome?: string }) {
  return (
    <li className="flex items-start justify-between gap-4 border-b border-border-subtle/60 py-2.5 last:border-0" data-constatacao={c.id} data-tipo={c.tipo}>
      <div className="min-w-0">
        <p className="font-body text-sm leading-relaxed text-text-body">{c.texto}</p>
        {c.tipo === "erro" && study && heroiNome && (
          <Link href={replayUrl(String(study.matchId), { t: study.t, heroi: study.heroiIndex })} className={cn(textLink, "mt-1 inline-block font-body text-sm")}>
            {t("studyVer", { rotulo: study.fonte === "pro" ? "Pro" : "Immortal", heroi: heroiNome, tempo: relogio(study.t) })}
            {study.nivel === "basico" && ` ${t("studyBasico")}`}
          </Link>
        )}
      </div>
      <Custo c={c} t={t} locale={locale} />
    </li>
  );
}

function Lista({ itens, vazio, t, locale, marca, study, heroiNome }: { itens: Constatacao[]; vazio: string; t: T; locale: string; marca: string; study?: Record<string, StudyLink>; heroiNome?: string }) {
  if (itens.length === 0) return <p className="font-body text-sm text-text-muted">{vazio}</p>;
  return (
    <ul data-resumo={marca}>
      {itens.map((c) => (
        <Item key={c.id} c={c} t={t} locale={locale} study={study?.[c.id] ?? null} heroiNome={heroiNome} />
      ))}
    </ul>
  );
}

/** O comparativo só de exibição: você contra a mediana Divine/Immortal no mesmo herói. Some sem dados. */
function Comparativo({ c, minutos, t, locale }: { c: ComparativoBenchmark; minutos: number; t: T; locale: string }) {
  const linhas = STATS_BENCHMARK.filter((stat) => c.stats[stat] && c.valores[stat] !== undefined).map((stat) => {
    const bench = c.stats[stat]!;
    const valor = c.valores[stat]!;
    const comp = compararComBenchmark(stat, valor, minutos, bench);
    const fmt = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: stat === "last_hits_per_min" ? 1 : 0 });
    return { stat, valor, bench, comp, fmt };
  });
  if (linhas.length === 0) return null;
  return (
    <Panel className="px-5 py-4">
      <h2 className={`mb-1 ${TITULO_SECAO}`}>{t("comparativoTitulo", { rotulo: c.rotulo })}</h2>
      <p className="mb-2 font-body text-sm text-text-muted">{t("comparativoSubtitulo")}</p>
      <ul>
        {linhas.map(({ stat, valor, bench, comp, fmt }) => (
          <li key={stat} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-border-subtle/60 py-2.5 last:border-0">
            <span className="font-body text-sm text-text-body">{NOME_DA_ESTATISTICA[stat] ?? stat}</span>
            <span className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-right">
              <span className="font-body text-sm tabular-nums text-text-muted">
                {t("comparativoVoce")}: <strong className="font-display text-text-display">{fmt(valor)}</strong>
              </span>
              <span className="font-body text-sm tabular-nums text-text-muted">
                {t("comparativoMediana", { rotulo: c.rotulo })}: <strong className="font-display text-text-display">{fmt(bench.mediana)}</strong>
              </span>
              <span className={cn("font-display text-sm font-bold tabular-nums", comp.acima ? "text-play-primary" : "text-brand-text")}>
                {comp.diferenca > 0 ? "+" : ""}
                {fmt(comp.diferenca)}
                {comp.custoOuro !== null && comp.custoOuro !== 0 && (
                  <span className="ml-2 font-body text-xs font-normal text-text-muted">
                    ({t("comparativoCusto", { ouro: Math.abs(comp.custoOuro).toLocaleString(locale) })})
                  </span>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Numeros({ r, t, locale }: { r: RelatorioPartida; t: T; locale: string }) {
  const p = r.partida;
  const n = (valor: string, rotulo: string, dica: ReturnType<typeof dicaEstatistica>) => (
    <div>
      <dd className="font-display-condensed text-[1.9rem] leading-none tabular-nums text-gold">{valor}</dd>
      <dt {...dica} className={`mt-1 ${ROTULO}`}>{rotulo}</dt>
    </div>
  );
  return (
    <dl className="flex flex-wrap gap-x-2 gap-y-1 max-sm:order-last max-sm:col-span-full max-sm:justify-between sm:gap-x-4 lg:gap-x-8">
      {n(p.kda.join("/"), t("colKda"), dicaEstatistica("kda", { focavel: false }))}
      {n(inteiro(p.gpm, locale), t("colGpm"), dicaEstatistica("gpm", { focavel: false }))}
      {n(inteiro(p.xpm, locale), t("colXpm"), dicaEstatistica("xpm", { focavel: false }))}
      {n(notaTexto(p.nota, locale), t("colNota"), dicaEstatistica("notaDesempenho", { focavel: false }))}
    </dl>
  );
}

function Cabeca({ r, t, locale }: { r: RelatorioPartida; t: T; locale: string }) {
  const p = r.partida;
  return (
    <Panel className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 px-3 py-2 sm:flex sm:flex-wrap sm:gap-x-3 md:gap-x-6 lg:px-4">
      <HeroiRetrato heroId={p.heroiId} tamanho="md" />
      <div className="min-w-0 flex-1 basis-44 space-y-0.5">
        <p className="font-display text-xl font-bold uppercase tracking-[0.06em] text-text-display">{nomeDoHeroiNa(p.heroiId, locale)}</p>
        <p className="flex flex-wrap items-center gap-2 font-body text-sm text-text-muted">
          <span className={cn("font-display font-bold uppercase tracking-[0.08em]", p.vitoria ? "text-play-primary" : p.vitoria === false ? "text-brand-text" : "text-text-faded")}>
            {p.vitoria === null ? t("semResultado") : p.vitoria ? t("vitoria") : t("derrota")}
          </span>
          <span>{t("posicao", { n: p.posicao })}</span>
          <span>{t("duracao", { min: Math.round(p.duracaoS / 60) })}</span>
          <span className={plate({ kind: "tag", small: true })}>{p.fonte === "liga" ? t("fonteLiga") : t("fonteRanked")}</span>
        </p>
      </div>
      <Numeros r={r} t={t} locale={locale} />
      <Link href={partyMatchHref(p.id)} className={cn(textLink, "ml-auto min-h-10 min-w-10 justify-center gap-2")} data-ver-placar={p.id}>
        <span className="max-sm:sr-only">{t("verPlacar")}</span>
        <ExternalLink size={13} aria-hidden="true" />
      </Link>
    </Panel>
  );
}

/** `live`: a faixa da análise na live (só de quem assina), logo após a revisão do lance. */
export async function RelatorioView({ relatorio, mostrarAssinar, live, study }: { relatorio: RelatorioPartida; mostrarAssinar: boolean; live?: ReactNode; study?: Record<string, StudyLink> }) {
  const t = await getTranslations("minhasPartidas");
  const meta = await getTranslations("planos.report");
  const locale = await getLocale();
  const { resumo, partida } = relatorio;
  const heroiNome = nomeDoHeroiNa(partida.heroiId, locale);
  const heroi = heroById(partida.heroiId);
  // Usa a função exibida no relatório. Não inclui ID da partida, medalha ou data no link.
  const position = Number.isInteger(partida.posicao) && partida.posicao >= 1 && partida.posicao <= 5 ? partida.posicao : null;
  const hrefMeta = heroi ? heroHref(heroSlug(heroi.name_en), { position, faixa: null, tab: "build" }, {}) : "/meta";
  return (
    <article className="min-w-0 space-y-3" data-relatorio={partida.id} data-completo={partida.analisada ? "1" : "0"}>
      <RelatorioReplayButton
        id={partida.id}
        enabled={partida.analisada}
        label={t("replayReport")}
        loading={t("replayCarregando")}
        heading={(
          <>
            <h1 className="font-display-condensed text-xl uppercase leading-none tracking-wide text-text-display sm:text-2xl md:text-3xl">{t("relatorioTitulo")}</h1>
            <p className="font-body text-sm text-text-muted max-lg:sr-only" data-relatorio-subtitulo="">{t("relatorioSubtitulo")}</p>
          </>
        )}
      >
        <Cabeca r={relatorio} t={t} locale={locale} />
      </RelatorioReplayButton>
      {live}
      {!partida.analisada && <p className="font-body text-sm text-text-muted" data-aguardando-analise="">{t("aguardandoAnalise")}</p>}
      <div className="grid gap-3 xl:grid-cols-2">
        <Panel tone="live" className="px-5 py-4">
          <h2 className={`mb-1 ${TITULO_SECAO}`}>{t("erros")}</h2>
          <Lista itens={resumo.erros} vazio={t("semErros")} t={t} locale={locale} marca="erros" study={study} heroiNome={heroiNome} />
        </Panel>
        <Panel className="px-5 py-4">
          <h2 className={`mb-1 ${TITULO_SECAO}`}>{t("acertos")}</h2>
          <Lista itens={resumo.acertos} vazio={t("semAcertos")} t={t} locale={locale} marca="acertos" />
        </Panel>
      </div>
      <Panel tone="gold" className="px-5 py-4" data-tarefa={resumo.tarefa.regra}>
        <h2 className={`mb-2 ${TITULO_SECAO}`}>{t("tarefa")}</h2>
        <p className="font-body text-base leading-relaxed text-text-display">{resumo.tarefa.texto}</p>
        <Link href={hrefMeta} prefetch={false} className={cn(textLink, "mt-3 inline-block font-body text-sm")}>
          {heroi ? t("verFichaHeroi", { heroi: heroiNome }) : meta("metaCta")}
        </Link>
      </Panel>
      {relatorio.comparativo && <Comparativo c={relatorio.comparativo} minutos={partida.duracaoS / 60} t={t} locale={locale} />}
      <section aria-labelledby="mp-todas" className="space-y-2">
        <h2 id="mp-todas" className={ROTULO}>{t("todas")}</h2>
        <Panel className="px-5 py-2">
          <Lista itens={relatorio.constatacoes} vazio={t("semErros")} t={t} locale={locale} marca="todas" study={study} heroiNome={heroiNome} />
        </Panel>
      </section>
      {mostrarAssinar && (
        <Panel className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <p className="font-body text-base text-text-body">{t("assinarParaMais")}</p>
          <Link href="/planos" className={plate({ kind: "cta" })}>
            {t("assinar")}
          </Link>
        </Panel>
      )}
    </article>
  );
}
