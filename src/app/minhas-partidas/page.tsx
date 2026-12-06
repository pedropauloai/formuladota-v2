// /minhas-partidas: só as ranked da conta da pessoa, com a tendência, o Relatório FORMULADOTA de cada uma e o pedido
// da análise na live (spec: docs/battlepass/analise.md). A lista simples é aberta: quem está logado com a Steam
// vinculada vê as ranked mesmo sem assinar; Relatório, tendência e análise na live são do assinante. Quem não assina
// e não tem a Steam vê o que é e como assinar, e o relatório grátis. As partidas dos lobbies do site NÃO entram aqui:
// ficam em /partidas. Atrás da chave minhas_partidas: desligada, 404 para todos, inclusive o admin. A visita só lê o
// banco; a busca na OpenDota é da ação que a página chama quando a lista venceu.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { ClientShell } from "@/components/client-shell/shell";
import { Panel, plate, textLink, v2Page } from "@/components/v2";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { acessoDe, dadosDaPagina, relatorioGratisDe } from "@/lib/analise/pagina-server";
import { liveDaPessoaOuNada, type LiveDaPessoa } from "@/lib/analise/live-server";
import type { StatusPedido } from "@/lib/analise/live";
import { ExplicacaoMinhasPartidas } from "@/components/minhas-partidas/explicacao";
import { TendenciaDasPartidas } from "@/components/minhas-partidas/tendencia";
import { ListaDePartidas, type LiveNaLista } from "@/components/minhas-partidas/lista";
import { EstadoDaLive } from "@/components/minhas-partidas/live-estado";
import { AtualizarPartidas } from "@/components/minhas-partidas/atualizar";
import { RelatorioGratis } from "@/components/minhas-partidas/relatorio-gratis";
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

/** O convite do Battlepass para quem vê a lista simples: o que é exclusivo do assinante e o relatório grátis. */
async function UpsellLista({ gratis, gratisId }: { gratis: "disponivel" | "usado"; gratisId: string | null }) {
  const t = await getTranslations("minhasPartidas");
  return (
    <section aria-labelledby="mp-upsell" data-upsell="">
      <Panel className="space-y-4 px-6 py-6 md:px-8">
        <h2 id="mp-upsell" className="font-display text-lg font-bold uppercase tracking-[0.06em] text-text-display">
          {t("upsellTitulo")}
        </h2>
        <p className="max-w-2xl font-body text-sm text-text-body">{t("upsellTexto")}</p>
        <div className="flex flex-wrap items-start gap-3">
          <Link href="/planos" className={plate({ kind: "cta" })} data-assinar="">
            {t("assinar")}
          </Link>
          {gratis === "disponivel" ? (
            <RelatorioGratis rotulo={t("gratisBotao")} nota={t("gratisNota")} semRanked={t("gratisSemRanked")} falhou={t("gratisFalhou")} />
          ) : gratisId ? (
            <Link href={`/minhas-partidas/${gratisId}`} className={plate({ kind: "ghost" })} data-gratis-link={gratisId}>
              {t("gratisVer")}
            </Link>
          ) : null}
        </div>
      </Panel>
    </section>
  );
}

async function Conteudo({ userId, modo, gratis, gratisId }: { userId: string; modo: "assinante" | "lista"; gratis?: "disponivel" | "usado"; gratisId?: string | null }) {
  const [t, locale, dados, live] = await Promise.all([
    getTranslations("minhasPartidas"),
    getLocale(),
    dadosDaPagina(userId),
    modo === "assinante" ? liveDaPessoaOuNada(userId, true) : Promise.resolve(null),
  ]);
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
      <p className="rounded-md border border-border-subtle bg-bg-elevated/50 px-4 py-2.5 font-body text-sm text-text-body">
        {t.rich("avisoSeparacao", { link: (chunks) => <Link href="/partidas" className={textLink}>{chunks}</Link> })}
      </p>
      {modo === "assinante" && live && <EstadoDaLive live={live} />}
      {dados.partidas.length === 0 ? (
        <Panel className="px-6 py-10 text-center" data-sem-partidas="">
          <p className="font-display text-lg font-bold uppercase tracking-[0.06em] text-text-display">{t("semPartidasTitulo")}</p>
          <p className="mx-auto mt-2 max-w-md font-body text-sm text-text-muted">{t("semPartidasTexto")}</p>
        </Panel>
      ) : (
        <>
          {modo === "assinante" && <TendenciaDasPartidas tendencia={dados.tendencia} />}
          <ListaDePartidas partidas={dados.partidas} comRelatorio={dados.comRelatorio} live={naLista(live, carencia)} simples={modo === "lista"} />
        </>
      )}
      {modo === "lista" && <UpsellLista gratis={gratis ?? "usado"} gratisId={gratisId ?? null} />}
    </>
  );
}

export default async function MinhasPartidasPage() {
  const user = await getCurrentUser();
  const acesso = await acessoDe(user?.id ?? null);
  if (acesso.estado.tipo === "desligada") notFound();
  return (
    <ClientShell currentRoute="/minhas-partidas" hideRightSidebar>
      <div className={cn(v2Page, CONTEUDO)} data-minhas-partidas={acesso.estado.tipo}>
        {acesso.estado.tipo === "assinante" && acesso.userId ? (
          <Conteudo userId={acesso.userId} modo="assinante" />
        ) : acesso.estado.tipo === "lista" && acesso.userId ? (
          <Conteudo userId={acesso.userId} modo="lista" gratis={acesso.estado.gratis} gratisId={await relatorioGratisDe(acesso.userId)} />
        ) : (
          <ExplicacaoMinhasPartidas estado={acesso.estado} gratisId={await relatorioGratisDe(acesso.userId)} />
        )}
      </div>
    </ClientShell>
  );
}
