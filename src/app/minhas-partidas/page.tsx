// /minhas-partidas: as ranked do assinante e as partidas dos lobbies do site, com a tendência, o Relatório FORMULADOTA de
// cada uma e o pedido da análise na live (spec: docs/battlepass/analise.md). Quem não assina vê o que é e como
// assinar, e o relatório grátis. Atrás da chave minhas_partidas: desligada, 404 para todos, inclusive o admin. A visita
// só lê o banco; a busca na OpenDota é da ação que a página chama quando a lista venceu.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { ClientShell } from "@/components/client-shell/shell";
import { Panel, v2Page } from "@/components/v2";
import { cn } from "@/lib/utils";
import { acessoDe, dadosDaPagina, relatorioGratisDe } from "@/lib/analise/pagina-server";
import { liveDaPessoaOuNada, type LiveDaPessoa } from "@/lib/analise/live-server";
import type { StatusPedido } from "@/lib/analise/live";
import { ExplicacaoMinhasPartidas } from "@/components/minhas-partidas/explicacao";
import { TendenciaDasPartidas } from "@/components/minhas-partidas/tendencia";
import { ListaDePartidas, type LiveNaLista } from "@/components/minhas-partidas/lista";
import { EstadoDaLive } from "@/components/minhas-partidas/live-estado";
import { AtualizarPartidas } from "@/components/minhas-partidas/atualizar";
import { diaMes, hora } from "@/components/minhas-partidas/comum";

export const dynamic = "force-dynamic";

const CONTEUDO = "mx-auto w-full max-w-6xl space-y-6 overflow-x-clip px-4 py-6 md:px-8 md:py-8 min-[2600px]:max-w-[1500px]";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("minhasPartidas");
  return { title: t("metaTitle"), description: t("metaDescription") };
}

/** O estado do último pedido de cada partida (o mais novo vale) e a linha da carência, para a lista. */
function naLista(live: LiveDaPessoa | null, carencia: string | null): LiveNaLista | null {
  if (!live) return null;
  const porPartida = new Map<number, StatusPedido>();
  for (const p of [...live.pedidos].reverse()) porPartida.set(p.dotaMatchId, p.status);
  return { pode: live.pode, carencia, porPartida };
}

async function Conteudo({ userId }: { userId: string }) {
  const [t, locale, dados, live] = await Promise.all([getTranslations("minhasPartidas"), getLocale(), dadosDaPagina(userId), liveDaPessoaOuNada(userId, true)]);
  const carencia = live?.liberaEm ? t("liveCarencia", { data: diaMes(live.liberaEm, locale), hora: hora(live.liberaEm, locale) }) : null;
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display-condensed text-[2.6rem] uppercase leading-none text-text-display">{t("titulo")}</h1>
        <div className="space-y-1 text-right">
          {dados.listaEm && <p className="font-body text-sm text-text-muted">{t("listaEm", { hora: hora(dados.listaEm, locale) })}</p>}
          {dados.erroDaLista && <p className="font-body text-sm text-text-muted">{t("erroLista")}</p>}
          <AtualizarPartidas precisa={dados.precisaAtualizar} buscando={t("buscando")} />
        </div>
      </header>
      {live && <EstadoDaLive live={live} />}
      {dados.partidas.length === 0 ? (
        <Panel className="px-6 py-10 text-center" data-sem-partidas="">
          <p className="font-display text-lg font-bold uppercase tracking-[0.06em] text-text-display">{t("semPartidasTitulo")}</p>
          <p className="mx-auto mt-2 max-w-md font-body text-sm text-text-muted">{t("semPartidasTexto")}</p>
        </Panel>
      ) : (
        <>
          <TendenciaDasPartidas tendencia={dados.tendencia} />
          <ListaDePartidas partidas={dados.partidas} comRelatorio={dados.comRelatorio} live={naLista(live, carencia)} />
        </>
      )}
    </>
  );
}

export default async function MinhasPartidasPage() {
  const user = await getCurrentUser();
  const acesso = await acessoDe(user?.id ?? null);
  if (acesso.estado.tipo === "desligada") notFound();
  const assinante = acesso.estado.tipo === "assinante" && acesso.userId !== null;
  return (
    <ClientShell currentRoute="/minhas-partidas" hideRightSidebar>
      <div className={cn(v2Page, CONTEUDO)} data-minhas-partidas={acesso.estado.tipo}>
        {assinante && acesso.userId ? (
          <Conteudo userId={acesso.userId} />
        ) : (
          <ExplicacaoMinhasPartidas estado={acesso.estado} gratisId={await relatorioGratisDe(acesso.userId)} />
        )}
      </div>
    </ClientShell>
  );
}
