// A tendência de Minhas partidas: os números gerais, a tabela por herói e por posição (vitória, ouro, experiência e a
// nota do motor de MMR) e o ouro e a experiência por minuto das últimas partidas. Denso, como o pós-jogo do cliente.

import { getLocale, getTranslations } from "next-intl/server";
import { Panel } from "@/components/v2";
import { dicaEstatistica, type AtributosDica, type SemDica } from "@/lib/dota/dicas/alvo";
import type { LinhaDeTendencia, Tendencia } from "@/lib/analise/tendencia";
import { HeroiRetrato, inteiro, nomeDoHeroiNa, notaTexto, pct, TITULO_SECAO } from "./comum";
import { SerieOuroXp } from "./serie";

type T = Awaited<ReturnType<typeof getTranslations>>;

const ROTULO = "font-display text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-text-muted";
const CELULA = "px-2 py-1.5 text-right font-body text-sm tabular-nums text-text-body";

function Numero({ valor, rotulo, dica }: { valor: string; rotulo: string; dica: AtributosDica | SemDica }) {
  return (
    <div className="min-w-0">
      <dd className="font-display-condensed text-[2.4rem] leading-none tabular-nums text-gold">{valor}</dd>
      <dt {...dica} className={`mt-1 ${ROTULO}`}>{rotulo}</dt>
    </div>
  );
}

function Colunas({ primeira, t }: { primeira: string; t: T }) {
  return (
    <thead>
      <tr className="border-b border-border-subtle">
        <th scope="col" className={`px-2 py-1.5 text-left ${ROTULO}`}>{primeira}</th>
        <th scope="col" className={`px-2 py-1.5 text-right ${ROTULO}`}>{t("colPartidas")}</th>
        <th scope="col" {...dicaEstatistica("winRate", { focavel: false })} className={`px-2 py-1.5 text-right ${ROTULO}`}>{t("colVitorias")}</th>
        <th scope="col" {...dicaEstatistica("gpm", { focavel: false })} className={`px-2 py-1.5 text-right ${ROTULO}`}>{t("colGpm")}</th>
        <th scope="col" {...dicaEstatistica("xpm", { focavel: false })} className={`px-2 py-1.5 text-right ${ROTULO}`}>{t("colXpm")}</th>
        <th scope="col" {...dicaEstatistica("notaDesempenho", { focavel: false })} className={`px-2 py-1.5 text-right ${ROTULO}`}>{t("colNota")}</th>
      </tr>
    </thead>
  );
}

function Linha({ linha, cabeca, locale }: { linha: LinhaDeTendencia; cabeca: React.ReactNode; locale: string }) {
  return (
    <tr className="border-b border-border-subtle/60 last:border-0">
      <th scope="row" className="whitespace-nowrap px-2 py-1.5 text-left font-body text-sm font-medium text-text-display">{cabeca}</th>
      <td className={CELULA}>{linha.partidas}</td>
      <td className={CELULA}>{pct(linha.taxa)}</td>
      <td className={CELULA}>{inteiro(linha.gpm, locale)}</td>
      <td className={CELULA}>{inteiro(linha.xpm, locale)}</td>
      <td className={`${CELULA} text-gold`}>{notaTexto(linha.nota, locale)}</td>
    </tr>
  );
}

function PorHeroi({ linhas, t, locale }: { linhas: LinhaDeTendencia[]; t: T; locale: string }) {
  return (
    <Panel className="px-3 py-3" data-tendencia="heroi">
      <h3 className={`mb-2 px-2 ${ROTULO}`}>{t("porHeroi")}</h3>
      <table className="w-full border-collapse">
        <Colunas primeira={t("colHeroi")} t={t} />
        <tbody>
          {linhas.map((l) => (
            <Linha
              key={l.chave}
              linha={l}
              locale={locale}
              cabeca={
                <span className="flex items-center gap-2.5">
                  <HeroiRetrato heroId={l.chave} />
                  <span className="truncate">{nomeDoHeroiNa(l.chave, locale)}</span>
                </span>
              }
            />
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function PorPosicao({ linhas, t, locale }: { linhas: LinhaDeTendencia[]; t: T; locale: string }) {
  const nome = (n: number) => t(`posicao${n}` as "posicao1");
  return (
    <Panel className="px-3 py-3" data-tendencia="posicao">
      <h3 className={`mb-2 px-2 ${ROTULO}`}>{t("porPosicao")}</h3>
      <table className="w-full border-collapse">
        <Colunas primeira={t("colPosicao")} t={t} />
        <tbody>
          {linhas.map((l) => (
            <Linha key={l.chave} linha={l} locale={locale} cabeca={`${l.chave} · ${nome(l.chave)}`} />
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

export async function TendenciaDasPartidas({ tendencia }: { tendencia: Tendencia }) {
  const [t, locale] = await Promise.all([getTranslations("minhasPartidas"), getLocale()]);
  return (
    <section aria-labelledby="mp-tendencia" className="space-y-3">
      <h2 id="mp-tendencia" className={TITULO_SECAO}>{t("tendencia")}</h2>
      <dl className="flex flex-wrap gap-x-10 gap-y-4" data-tendencia="numeros">
        <Numero valor={String(tendencia.partidas)} rotulo={t("statPartidas")} dica={{}} />
        <Numero valor={pct(tendencia.taxa)} rotulo={t("statVitorias")} dica={dicaEstatistica("winRate", { focavel: false })} />
        <Numero valor={inteiro(tendencia.gpm, locale)} rotulo={t("statGpm")} dica={dicaEstatistica("gpm", { focavel: false })} />
        <Numero valor={inteiro(tendencia.xpm, locale)} rotulo={t("statXpm")} dica={dicaEstatistica("xpm", { focavel: false })} />
        <Numero valor={notaTexto(tendencia.nota, locale)} rotulo={t("statNota")} dica={dicaEstatistica("notaDesempenho", { focavel: false })} />
      </dl>
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
        <PorHeroi linhas={tendencia.porHeroi} t={t} locale={locale} />
        {tendencia.porPosicao.length > 0 && <PorPosicao linhas={tendencia.porPosicao} t={t} locale={locale} />}
      </div>
      {tendencia.serie.length > 1 && (
        <Panel className="px-4 py-3">
          <h3 className={`mb-2 ${ROTULO}`}>{t("serie", { n: tendencia.serie.length })}</h3>
          <SerieOuroXp pontos={tendencia.serie} rotulo={t("serie", { n: tendencia.serie.length })} gpm={t("serieGpm")} xpm={t("serieXpm")} />
        </Panel>
      )}
    </section>
  );
}
