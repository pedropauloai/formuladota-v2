// /admin/loja/analises: a fila da análise na live, ligada à mesa da live (/admin/loja/fila). Os pedidos de quem
// assina o Battlepass, do mais antigo para o mais novo, com o nick, a medalha, o herói, o resultado, o placar e a
// linha da pessoa; o PPA marca analisada (com o link do VOD) ou recusa (com o motivo). Embaixo, as decisões dos
// últimos 30 dias. Atrás da chave minhas_partidas, como o pedido. Spec: docs/battlepass/analise.md.

import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireAdminPage } from "@/lib/auth/admin-page";
import { minhasPartidasOn } from "@/lib/analise/flag";
import { filaDaLive, type PedidoNaFila } from "@/lib/analise/live-server";
import { valveMedal } from "@/lib/dota/rank-badges";
import { partyMatchHref } from "@/lib/dota/match-href";
import { DotaRankMedal } from "@/components/ui/dota-rank-medal";
import { HeroiRetrato, dataCurta, diaMes, nomeDoHeroiNa } from "@/components/minhas-partidas/comum";
import { panel, plate, textLink, v2Page } from "@/components/v2";
import { cn } from "@/lib/utils";
import { DecidirPedido } from "./decidir";

export const metadata = { title: "Análises na live | Admin FORMULADOTA" };
export const dynamic = "force-dynamic";

const LINHA = "grid gap-x-4 gap-y-2 border-b border-border-subtle/60 px-4 py-3 last:border-0 lg:grid-cols-[minmax(0,220px)_44px_minmax(0,190px)_80px_96px_minmax(0,1fr)] lg:items-center";

function Quem({ p }: { p: PedidoNaFila }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {p.avatarUrl ? (
        <Image src={p.avatarUrl} alt="" width={32} height={32} unoptimized className="size-8 shrink-0 rounded-sm object-cover" />
      ) : (
        <span aria-hidden="true" className="size-8 shrink-0 rounded-sm bg-bg-elevated" />
      )}
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-text-display" data-nick="">{p.nome}</span>
        <span className="block text-xs tabular-nums text-text-muted">{dataCurta(p.criadoEm, "pt")}</span>
      </span>
    </span>
  );
}

function Medalha({ rankTier }: { rankTier: number | null }) {
  const medalha = valveMedal(rankTier);
  if (!medalha) return <span className="text-xs text-text-faded" data-medalha="">-</span>;
  return (
    <span data-medalha={rankTier ?? ""}>
      <DotaRankMedal rank={medalha.rank} stars={medalha.stars} size="sm" tooltip={false} />
    </span>
  );
}

function Partida({ p }: { p: PedidoNaFila }) {
  const resultado = p.vitoria === null ? "Sem resultado" : p.vitoria ? "Vitória" : "Derrota";
  return (
    <>
      <span className="flex min-w-0 items-center gap-2">
        {p.heroiId !== null && <HeroiRetrato heroId={p.heroiId} />}
        <span className="truncate text-sm text-text-display" data-heroi="">{p.heroiId === null ? "-" : nomeDoHeroiNa(p.heroiId, "pt")}</span>
      </span>
      <span className={cn("text-sm font-semibold uppercase tracking-wide", p.vitoria ? "text-play-primary" : p.vitoria === false ? "text-brand-text" : "text-text-faded")} data-resultado="">
        {resultado}
      </span>
      <a href={partyMatchHref(String(p.dotaMatchId))} target="_blank" rel="noopener noreferrer" className={cn(textLink, "gap-1.5")} data-placar={p.dotaMatchId}>
        Placar
        <ExternalLink size={13} aria-hidden="true" />
      </a>
    </>
  );
}

function NaFila({ p }: { p: PedidoNaFila }) {
  return (
    <li className={LINHA} data-pedido={p.id} data-status={p.status}>
      <Quem p={p} />
      <Medalha rankTier={p.rankTier} />
      <Partida p={p} />
      <span className="flex min-w-0 flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <span className="min-w-0 text-sm text-text-body" data-nota="">{p.nota ? `“${p.nota}”` : <span className="text-text-faded">Sem linha</span>}</span>
        <DecidirPedido id={p.id} status="na_fila" vodUrl={null} />
      </span>
    </li>
  );
}

function Decidida({ p }: { p: PedidoNaFila }) {
  const quando = p.decididoEm ? diaMes(p.decididoEm, "pt") : "";
  return (
    <li className={LINHA} data-pedido={p.id} data-status={p.status}>
      <Quem p={p} />
      <Medalha rankTier={p.rankTier} />
      <Partida p={p} />
      <span className="flex min-w-0 flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {p.status === "analisada" ? (
          <span className="flex min-w-0 flex-wrap items-center gap-3 text-sm text-text-body">
            <span className={plate({ kind: "tag", small: true })}>Analisada em {quando}</span>
            {p.vodUrl && (
              <a href={p.vodUrl} target="_blank" rel="noopener noreferrer" className={cn(textLink, "gap-1.5")} data-vod="">
                VOD
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </span>
        ) : (
          <span className="min-w-0 text-sm text-text-body">
            <span className={plate({ kind: "tag", tone: "live", small: true })}>Recusada em {quando}</span>
            <span className="ml-3 text-text-muted" data-motivo="">{p.motivo}</span>
          </span>
        )}
        {p.status === "analisada" && <DecidirPedido id={p.id} status="analisada" vodUrl={p.vodUrl} />}
      </span>
    </li>
  );
}

export default async function AnalisesNaLivePage() {
  await requireAdminPage();
  if (!(await minhasPartidasOn())) notFound();
  const fila = await filaDaLive();
  return (
    // Uma lista só: mais estreita que a mesa (que usa a tela inteira em duas colunas), para a decisão ficar perto da linha.
    <div className={cn(v2Page, "mx-auto max-w-[1440px] space-y-6 overflow-x-clip p-4 md:p-6")} data-analises-live="">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href="/admin/loja/fila" aria-label="Mesa da live" title="Mesa da live" className={cn(plate({ kind: "ghost", small: true }), "size-9 min-h-9 px-0")}>
          <ArrowLeft size={16} aria-hidden="true" />
        </Link>
        <h1 className="font-display-condensed text-[2.5rem] uppercase leading-none tracking-wide text-text-display">Análises na live</h1>
        <span className="flex items-baseline gap-1.5">
          <span className="font-display-condensed text-[1.875rem] leading-none tabular-nums text-gold" data-na-fila={fila.naFila.length}>{fila.naFila.length}</span>
          <span className="text-sm text-text-muted">na fila</span>
        </span>
      </header>
      <section className={panel()} aria-label="Na fila">
        {fila.naFila.length === 0 ? (
          <p className="px-4 py-6 text-sm text-text-muted">Nenhum pedido na fila.</p>
        ) : (
          <ul data-lista="na_fila">
            {fila.naFila.map((p) => (
              <NaFila key={p.id} p={p} />
            ))}
          </ul>
        )}
      </section>
      {fila.decididas.length > 0 && (
        <section className="space-y-2" aria-labelledby="decididas">
          <h2 id="decididas" className="font-display text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-text-muted">
            Decididas nos últimos 30 dias
          </h2>
          <ul className={panel()} data-lista="decididas">
            {fila.decididas.map((p) => (
              <Decidida key={p.id} p={p} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
