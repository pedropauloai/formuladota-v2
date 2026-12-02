// A lista de Minhas partidas: as ranked importadas e as partidas dos lobbies do site, da mais nova para a mais antiga,
// com o herói, o resultado, V/M/A, ouro e experiência por minuto, a nota do motor de MMR e os links do placar e do
// relatório. A ranked que a OpenDota ainda não mandou inteira aparece como chegando, sem o relatório. Com a análise
// na live do mês livre (ou na carência da assinatura nova, que diz quando abre), cada partida guardada ganha o botão
// de pedir; a partida pedida mostra o estado do pedido.

import { getLocale, getTranslations } from "next-intl/server";
import { Radio } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel, plate } from "@/components/v2";
import { dicaEstatistica } from "@/lib/dota/dicas/alvo";
import { partyMatchHref } from "@/lib/dota/match-href";
import type { PartidaDaLista } from "@/lib/analise/pagina-server";
import type { StatusPedido } from "@/lib/analise/live";
import { dataCurta, HeroiRetrato, inteiro, nomeDoHeroiNa, notaTexto, TITULO_SECAO } from "./comum";
import { PedirNaLive } from "./live-pedir";

type T = Awaited<ReturnType<typeof getTranslations>>;

/** A análise na live na lista: se dá para pedir agora e o estado dos pedidos de cada partida. */
export interface LiveNaLista {
  pode: boolean;
  /** Na carência da assinatura nova: a linha de quando o pedido abre (o botão aparece e mostra só ela). */
  carencia: string | null;
  porPartida: Map<number, StatusPedido>;
}

// Cada linha é uma grade própria: só colunas de largura fixa (e uma flexível) mantêm o cabeçalho alinhado.
const COLUNAS = "md:grid md:grid-cols-[88px_minmax(0,1fr)_88px_88px_64px_64px_56px_88px_248px] md:items-center md:gap-x-3";
const ROTULO = "font-display text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-text-muted";
const NUMERO = "font-body text-sm tabular-nums text-text-body md:text-right";

function Cabecalho({ t }: { t: T }) {
  return (
    <div aria-hidden="true" className={cn("hidden border-b border-border-subtle px-4 py-2", COLUNAS)}>
      <span className={ROTULO}>{t("colData")}</span>
      <span className={ROTULO}>{t("colHeroi")}</span>
      <span className={ROTULO}>{t("colResultado")}</span>
      <span {...dicaEstatistica("kda", { focavel: false })} className={cn(ROTULO, "text-right")}>{t("colKda")}</span>
      <span {...dicaEstatistica("gpm", { focavel: false })} className={cn(ROTULO, "text-right")}>{t("colGpm")}</span>
      <span {...dicaEstatistica("xpm", { focavel: false })} className={cn(ROTULO, "text-right")}>{t("colXpm")}</span>
      <span {...dicaEstatistica("notaDesempenho", { focavel: false })} className={cn(ROTULO, "text-right")}>{t("colNota")}</span>
      <span className={ROTULO}>{t("colFila")}</span>
      <span />
    </div>
  );
}

function Resultado({ p, t }: { p: PartidaDaLista; t: T }) {
  if (p.vitoria === null) return <span className="font-body text-xs text-text-faded">{t("semResultado")}</span>;
  return (
    <span className={cn("font-display text-sm font-bold uppercase tracking-[0.08em]", p.vitoria ? "text-play-primary" : "text-brand-text")}>
      {p.vitoria ? t("vitoria") : t("derrota")}
    </span>
  );
}

/** O estado do pedido da partida, só o ícone: na fila (ouro) ou analisada (verde). */
function MarcaDaLive({ status, t }: { status: StatusPedido; t: T }) {
  const rotulo = status === "na_fila" ? t("liveNaFila") : t("liveTagAnalisada");
  return (
    <span
      role="img"
      aria-label={rotulo}
      title={rotulo}
      className={cn("inline-flex size-9 items-center justify-center", status === "na_fila" ? "text-gold" : "text-play-primary")}
      data-live-marca={status}
    >
      <Radio size={15} aria-hidden="true" />
    </span>
  );
}

function Acoes({ p, temRelatorio, live, locale, t }: { p: PartidaDaLista; temRelatorio: boolean; live: LiveNaLista | null; locale: string; t: T }) {
  const id = String(p.dotaMatchId);
  const status = live?.porPartida.get(p.dotaMatchId);
  const resultado = p.vitoria === null ? null : p.vitoria ? t("vitoria") : t("derrota");
  const resumo = [nomeDoHeroiNa(p.heroId, locale), resultado, dataCurta(p.inicio, locale)].filter(Boolean).join(" · ");
  return (
    <span className="flex gap-2 md:justify-end">
      <Link href={partyMatchHref(id)} aria-label={t("placarAria", { id })} className={plate({ kind: "ghost", small: true })} data-placar={id}>
        {t("placar")}
      </Link>
      {!p.pendente && (
        <Link
          href={`/minhas-partidas/${id}`}
          aria-label={t("relatorioAria", { id })}
          className={plate({ kind: "ghost", small: true })}
          data-com-relatorio={temRelatorio ? "1" : "0"}
          data-relatorio-link={id}
        >
          {t("relatorio")}
        </Link>
      )}
      {status === "na_fila" || status === "analisada" ? (
        <MarcaDaLive status={status} t={t} />
      ) : live && (live.pode || live.carencia) && !p.pendente ? (
        <PedirNaLive id={id} variante="linha" resumo={resumo} carencia={live.carencia} />
      ) : (
        // O lugar do ícone fica reservado: Placar e Relatório ficam na mesma coluna em todas as linhas.
        live && <span aria-hidden="true" className="hidden size-9 shrink-0 md:block" />
      )}
    </span>
  );
}

function Linha({ p, temRelatorio, live, locale, t }: { p: PartidaDaLista; temRelatorio: boolean; live: LiveNaLista | null; locale: string; t: T }) {
  return (
    <li
      className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border-subtle/60 px-4 py-2.5 last:border-0 hover:bg-bg-elevated/50", COLUNAS)}
      data-partida={p.dotaMatchId}
      data-fonte={p.fonte}
      data-pendente={p.pendente ? "1" : "0"}
    >
      <time dateTime={p.inicio} className="font-body text-sm tabular-nums text-text-muted">{dataCurta(p.inicio, locale)}</time>
      <span className="flex min-w-0 items-center gap-2.5">
        <HeroiRetrato heroId={p.heroId} />
        <span className="truncate font-body text-sm font-medium text-text-display">{nomeDoHeroiNa(p.heroId, locale)}</span>
      </span>
      <Resultado p={p} t={t} />
      <span className={NUMERO}>{`${p.abates}/${p.mortes}/${p.assistencias}`}</span>
      <span className={NUMERO}>{inteiro(p.gpm, locale)}</span>
      <span className={NUMERO}>{inteiro(p.xpm, locale)}</span>
      <span className={cn(NUMERO, "text-gold")}>{p.pendente ? t("chegando") : notaTexto(p.nota, locale)}</span>
      <span className={plate({ kind: "tag", tone: p.fonte === "liga" ? "gold" : "neutral", small: true })}>{p.fonte === "liga" ? t("fonteLiga") : t("fonteRanked")}</span>
      <Acoes p={p} temRelatorio={temRelatorio} live={live} locale={locale} t={t} />
    </li>
  );
}

export async function ListaDePartidas({ partidas, comRelatorio, live }: { partidas: PartidaDaLista[]; comRelatorio: Set<number>; live: LiveNaLista | null }) {
  const t = await getTranslations("minhasPartidas");
  const locale = await getLocale();
  return (
    <section aria-labelledby="mp-partidas" className="space-y-3">
      <h2 id="mp-partidas" className={TITULO_SECAO}>{t("partidas")}</h2>
      <div className={panel("neutral")}>
        <Cabecalho t={t} />
        <ul data-lista-partidas={partidas.length}>
          {partidas.map((p) => (
            <Linha key={`${p.fonte}-${p.dotaMatchId}`} p={p} temRelatorio={comRelatorio.has(p.dotaMatchId)} live={live} locale={locale} t={t} />
          ))}
        </ul>
      </div>
    </section>
  );
}
