// /minhas-partidas/[id]: o Relatório FORMULADOTA de uma partida da pessoa (ranked importada ou lobby do site). O assinante
// abre o de qualquer partida dele (montado e guardado na primeira visita), com o pedido da análise na live daquela
// partida; quem não assina, só o grátis. O resto vê o que é e como assinar. Atrás da chave minhas_partidas.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { ClientShell } from "@/components/client-shell/shell";
import { v2Page } from "@/components/v2";
import { cn } from "@/lib/utils";
import { PAGINA_RELATORIO } from "@/lib/analise/retorno-relatorio";
import { podeVerRelatorio } from "@/lib/analise/acesso";
import { acessoDe, relatorioGratisDe } from "@/lib/analise/pagina-server";
import { relatorioGuardado, relatorioParaMostrar } from "@/lib/analise/relatorio-server";
import { studyParaErros } from "@/lib/analise/study-server";
import { liveDaPessoaOuNada } from "@/lib/analise/live-server";
import type { RelatorioPartida } from "@/lib/analise/relatorio/tipos";
import { ExplicacaoMinhasPartidas } from "@/components/minhas-partidas/explicacao";
import { ReportOpenedBeacon } from "@/components/analytics/visit-beacon";
import { RelatorioView } from "@/components/minhas-partidas/relatorio-view";
import { EstadoDaLive } from "@/components/minhas-partidas/live-estado";
import { nomeDoHeroiNa } from "@/components/minhas-partidas/comum";

export const dynamic = "force-dynamic";

const CONTEUDO = "mx-auto w-full max-w-6xl overflow-x-clip px-4 py-6 md:px-8 md:py-8 min-[2600px]:max-w-[1500px]";

/** A faixa da análise na live no relatório de quem assina: o botão só quando a partida ainda não foi pedida. */
async function LiveDaPartida({ userId, relatorio }: { userId: string; relatorio: RelatorioPartida }) {
  const live = await liveDaPessoaOuNada(userId, true);
  if (!live) return null;
  const [t, locale] = await Promise.all([getTranslations("minhasPartidas"), getLocale()]);
  const p = relatorio.partida;
  // O pedido mais novo da partida vale (os pedidos vêm do mais novo para o mais antigo): recusada pode pedir de novo.
  const ultimoDaPartida = live.pedidos.find((x) => String(x.dotaMatchId) === p.id);
  const jaPedida = !!ultimoDaPartida && ultimoDaPartida.status !== "recusada";
  const resultado = p.vitoria === null ? null : p.vitoria ? t("vitoria") : t("derrota");
  const resumo = [nomeDoHeroiNa(p.heroiId, locale), resultado, t("partidaId", { id: p.id })].filter(Boolean).join(" · ");
  return <EstadoDaLive live={live} pedidoDaPartida={ultimoDaPartida ?? null} pedir={jaPedida ? undefined : { id: p.id, resumo }} />;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("minhasPartidas");
  // A página pública é /minhas-partidas. O relatório por ID depende da sessão;
  // o visitante vê a explicação, que não deve virar outra entrada na busca.
  return { title: t("relatorioTitulo"), description: t("metaDescription"), robots: { index: false, follow: true } };
}

export default async function RelatorioDaPartidaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{6,15}$/.test(id)) notFound();
  const user = await getCurrentUser();
  const acesso = await acessoDe(user?.id ?? null);
  if (acesso.estado.tipo === "desligada") notFound();
  const guardado = user && acesso.estado.tipo !== "indisponivel" ? await relatorioGuardado(user.id, Number(id)) : null;
  const pode = podeVerRelatorio(acesso.estado, guardado ? { gratis: guardado.gratis } : null);
  const relatorio = user && pode ? await relatorioParaMostrar(user.id, Number(id), { gratis: guardado?.gratis ?? false }) : null;
  const study = relatorio ? await studyParaErros(relatorio.relatorio) : {};
  if (user && pode && !relatorio) notFound();
  return (
    <ClientShell currentRoute={PAGINA_RELATORIO} hideRightSidebar backHref={relatorio ? PAGINA_RELATORIO : undefined}>
      <div className={cn(v2Page, relatorio ? "w-full min-w-0 px-2 pb-3 [--report-workspace-head:12rem] md:px-4 2xl:px-6" : CONTEUDO)} data-minhas-partidas={acesso.estado.tipo}>
        {relatorio ? (
          <>
            <ReportOpenedBeacon />
            <RelatorioView
              relatorio={relatorio.relatorio}
              mostrarAssinar={acesso.estado.tipo !== "assinante"}
              study={study}
              live={acesso.estado.tipo === "assinante" && user ? <LiveDaPartida userId={user.id} relatorio={relatorio.relatorio} /> : undefined}
            />
          </>
        ) : (
          <ExplicacaoMinhasPartidas estado={acesso.estado} gratisId={acesso.estado.tipo === "indisponivel" ? null : await relatorioGratisDe(acesso.userId)} />
        )}
      </div>
    </ClientShell>
  );
}
