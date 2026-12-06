// A lista de Minhas partidas: só as ranked da conta, da mais nova para a mais antiga, no mesmo padrão de
// cartão do histórico do perfil (HistoryRow): herói e resultado à esquerda, as estatísticas em blocos de
// valor e rótulo (duração, V/M/A, ouro e experiência por minuto e a nota do motor de MMR) e os botões do
// placar, do relatório e da live. Sem título de seção nem cabeçalho de colunas, como a aba Histórico: a
// lista é o conteúdo. A ranked que a OpenDota ainda não mandou inteira aparece como chegando, sem o
// relatório. Com a análise na live do mês livre (ou na carência da assinatura nova, que diz quando abre),
// cada partida guardada ganha o botão de pedir; a partida pedida mostra o estado do pedido. No modo
// simples (quem não assina), só o placar: Relatório e análise na live são do assinante.

import { getLocale, getTranslations } from "next-intl/server";
import { Radio } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import { dicaEstatistica } from "@/lib/dota/dicas/alvo";
import type { IdEstatistica } from "@/lib/dota/dicas/estatisticas";
import { partyMatchHref } from "@/lib/dota/match-href";
import type { PartidaDaLista } from "@/lib/analise/pagina-server";
import type { StatusPedido } from "@/lib/analise/live";
import { dataCurta, duracaoTexto, HeroiRetrato, inteiro, nomeDoHeroiNa, notaTexto } from "./comum";
import { PedirNaLive } from "./live-pedir";

type T = Awaited<ReturnType<typeof getTranslations>>;

/** A análise na live na lista: se dá para pedir agora e o estado dos pedidos de cada partida. */
export interface LiveNaLista {
  pode: boolean;
  /** Na carência da assinatura nova: a linha de quando o pedido abre (o botão aparece e mostra só ela). */
  carencia: string | null;
  porPartida: Map<number, StatusPedido>;
}

/** Bloco de estatística do cartão, como no HistoryRow: o valor em cima, o rótulo embaixo. */
function Stat({ label, dica, accent, children }: { label: string; dica?: IdEstatistica; accent: string; children: React.ReactNode }) {
  return (
    <div className="text-right" {...(dica ? dicaEstatistica(dica, { focavel: false }) : {})}>
      <p className={`font-display text-sm font-bold tabular-nums ${accent}`}>{children}</p>
      <p className="font-display text-[0.65rem] uppercase tracking-wide text-text-muted">{label}</p>
    </div>
  );
}

function Resultado({ p, t }: { p: PartidaDaLista; t: T }) {
  if (p.vitoria === null) return <span className="font-display text-[0.7rem] font-bold uppercase tracking-wide text-text-muted">{t("semResultado")}</span>;
  return (
    <span className={cn("font-display text-[0.7rem] font-bold uppercase tracking-wide", p.vitoria ? "text-play-primary" : "text-error")}>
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

function Acoes({ p, temRelatorio, live, locale, t, simples }: { p: PartidaDaLista; temRelatorio: boolean; live: LiveNaLista | null; locale: string; t: T; simples: boolean }) {
  const id = String(p.dotaMatchId);
  const status = live?.porPartida.get(p.dotaMatchId);
  const resultado = p.vitoria === null ? null : p.vitoria ? t("vitoria") : t("derrota");
  const resumo = [nomeDoHeroiNa(p.heroId, locale), resultado, dataCurta(p.inicio, locale)].filter(Boolean).join(" · ");
  return (
    <span className="flex shrink-0 gap-2 md:justify-end">
      <Link href={partyMatchHref(id)} aria-label={t("placarAria", { id })} className={plate({ kind: "ghost", small: true })} data-placar={id}>
        {t("placar")}
      </Link>
      {!simples && !p.pendente && (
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
      {!simples && (status === "na_fila" || status === "analisada" ? (
        <MarcaDaLive status={status} t={t} />
      ) : live && (live.pode || live.carencia) && !p.pendente ? (
        <PedirNaLive id={id} variante="linha" resumo={resumo} carencia={live.carencia} />
      ) : (
        // O lugar do ícone fica reservado: Placar e Relatório ficam na mesma coluna em todas as linhas.
        live && <span aria-hidden="true" className="hidden size-9 shrink-0 md:block" />
      ))}
    </span>
  );
}

function Linha({ p, temRelatorio, live, locale, t, simples }: { p: PartidaDaLista; temRelatorio: boolean; live: LiveNaLista | null; locale: string; t: T; simples: boolean }) {
  return (
    <li data-partida={p.dotaMatchId} data-pendente={p.pendente ? "1" : "0"}>
      <div
        className={cn(
          "flex flex-col gap-2.5 rounded-[var(--radius-md)] border border-l-[3px] border-border-subtle bg-bg-deep/80 p-2.5 backdrop-blur-sm transition-colors hover:bg-bg-surface/70 lg:flex-row lg:items-center",
          p.vitoria === null ? "border-l-border-strong" : p.vitoria ? "border-l-play-primary" : "border-l-error"
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <HeroiRetrato heroId={p.heroId} tamanho="card" />
          <div className="min-w-0">
            <p className="truncate font-body text-sm font-semibold text-text-display">{nomeDoHeroiNa(p.heroId, locale)}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Resultado p={p} t={t} />
              <span className="font-display text-[0.7rem] text-text-muted">· {dataCurta(p.inicio, locale)}</span>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4 sm:gap-5">
          <Stat label={t("colDuracao")} accent="text-text-display">
            {duracaoTexto(p.duracaoS)}
          </Stat>
          <Stat label={t("colKda")} dica="kda" accent="text-text-display">
            <span className="text-play-primary">{p.abates}</span>
            <span className="text-text-muted">/</span>
            <span className="text-error">{p.mortes}</span>
            <span className="text-text-muted">/</span>
            <span className="text-gold">{p.assistencias}</span>
          </Stat>
          <Stat label={t("colGpm")} dica="gpm" accent="text-gold">
            {inteiro(p.gpm, locale)}
          </Stat>
          <Stat label={t("colXpm")} dica="xpm" accent="text-gold">
            {inteiro(p.xpm, locale)}
          </Stat>
          <Stat label={t("colNota")} dica="notaDesempenho" accent="text-gold">
            {p.pendente ? t("chegando") : notaTexto(p.nota, locale)}
          </Stat>
        </div>
        <Acoes p={p} temRelatorio={temRelatorio} live={live} locale={locale} t={t} simples={simples} />
      </div>
    </li>
  );
}

export async function ListaDePartidas({ partidas, comRelatorio, live, simples = false }: { partidas: PartidaDaLista[]; comRelatorio: Set<number>; live: LiveNaLista | null; simples?: boolean }) {
  const t = await getTranslations("minhasPartidas");
  const locale = await getLocale();
  return (
    <ul className="space-y-2" data-lista-partidas={partidas.length}>
      {partidas.map((p) => (
        <Linha key={p.dotaMatchId} p={p} temRelatorio={comRelatorio.has(p.dotaMatchId)} live={live} locale={locale} t={t} simples={simples} />
      ))}
    </ul>
  );
}
