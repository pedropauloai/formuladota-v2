// A faixa da análise na live em Minhas partidas e no relatório: o último pedido (na fila da live, analisado em dd/mm
// com o link do VOD, ou recusado com o motivo) e o prazo do ciclo atual, ou quando volta. Na carência da
// assinatura nova, quando o pedido abre (o 8º dia). No relatório, com o botão de pedir a análise daquela partida.

import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { Panel, plate, textLink } from "@/components/v2";
import type { LiveDaPessoa, PedidoLive } from "@/lib/analise/live-server";
import { diaMes, hora, nomeDoHeroiNa } from "./comum";
import { PedirNaLive } from "./live-pedir";

type T = Awaited<ReturnType<typeof getTranslations>>;

const ROTULO = "font-display text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-text-muted";

function Ultimo({ p, t, locale }: { p: PedidoLive; t: T; locale: string }) {
  const heroi = p.heroiId === null ? null : nomeDoHeroiNa(p.heroiId, locale);
  if (p.status === "na_fila") {
    return (
      <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 font-body text-sm text-text-body" data-live-ultimo="na_fila">
        <span className={plate({ kind: "tag", tone: "gold", small: true })}>{t("liveNaFila")}</span>
        {heroi && <span className="text-text-display">{heroi}</span>}
        {p.nota && <span className="min-w-0 truncate text-text-muted">“{p.nota}”</span>}
      </p>
    );
  }
  if (p.status === "analisada") {
    return (
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-sm text-text-body" data-live-ultimo="analisada">
        <span className={plate({ kind: "tag", small: true })}>{t("liveAnalisada", { data: diaMes(p.decididoEm ?? p.criadoEm, locale) })}</span>
        {heroi && <span className="text-text-display">{heroi}</span>}
        {p.vodUrl && (
          <a href={p.vodUrl} target="_blank" rel="noopener noreferrer" className={cn(textLink, "gap-1.5")} data-live-vod="">
            {t("liveVerVod")}
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        )}
      </p>
    );
  }
  return (
    <p className="min-w-0 font-body text-sm text-text-body" data-live-ultimo="recusada">
      {t("liveRecusada", { motivo: p.motivo ?? "" })}
    </p>
  );
}

interface Props {
  live: LiveDaPessoa;
  /** No relatório: o pedido desta partida ou null. No Histórico, mantém o resumo geral. */
  pedidoDaPartida?: PedidoLive | null;
  /** No relatório: a partida que o botão pede e o resumo dela para a confirmação. */
  pedir?: { id: string; resumo: string };
}

export async function EstadoDaLive({ live, pedir, pedidoDaPartida }: Props) {
  const t = await getTranslations("minhasPartidas");
  const locale = await getLocale();
  const ultimo = pedidoDaPartida === undefined ? live.pedidos[0] ?? null : pedidoDaPartida;
  const janela = live.janelaAberta ? live.janela : null;
  const fim = janela ? { data: diaMes(janela.fim, locale), hora: hora(janela.fim, locale) } : null;
  const carencia = live.bloqueio === "carencia" && live.liberaEm ? t("liveCarencia", { data: diaMes(live.liberaEm, locale), hora: hora(live.liberaEm, locale) }) : null;
  return (
    <Panel tabIndex={-1} aria-live="polite" className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5" data-live-estado={live.pode ? "pode" : (live.bloqueio ?? "")}>
      <h2 className={cn(ROTULO, "flex items-center gap-2 text-text-display")}>
        <Radio size={15} aria-hidden="true" className="text-gold" />
        {t("liveTitulo")}
      </h2>
      {ultimo && <Ultimo p={ultimo} t={t} locale={locale} />}
      <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2">
        {live.bloqueio === "pedido_aberto" && pedidoDaPartida !== undefined && ultimo?.status !== "na_fila" && (
          <p className="font-body text-sm text-text-muted">{t("liveErroAberto")}</p>
        )}
        {live.pode && fim && <p className="font-body text-sm text-text-muted">{t("liveDisponivel", fim)}</p>}
        {live.bloqueio === "periodo_usado" && (
          <p className="font-body text-sm text-text-muted">
            {/* O fim do último ciclo não garante que haverá outra renovação. */}
            {janela && fim && janela.indice < janela.total ? t("liveProxima", fim) : t("liveErroUsado")}
          </p>
        )}
        {carencia && <p className="font-body text-sm text-text-muted" data-live-carencia="">{carencia}</p>}
        {(live.pode || carencia) && pedir && <PedirNaLive id={pedir.id} variante="relatorio" resumo={pedir.resumo} carencia={carencia} />}
      </div>
    </Panel>
  );
}
