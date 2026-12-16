// /minhas-partidas: a lista agora vive na aba Histórico da conta do perfil (/me?tab=conta) — esta rota só
// manda quem já vinculou a Steam para lá. Quem está vinculando mantém o contexto do relatório. O relatório continua
// em /minhas-partidas/<id>. Com a chave minhas_partidas desligada, 404 para todos, inclusive o admin
// (antes do redirect). O visitante ainda vê aqui o que é e como assinar: o /me exige login e o
// redirecionar direto para lá jogaria fora a explicação.

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { ClientShell } from "@/components/client-shell/shell";
import { v2Page } from "@/components/v2";
import { cn } from "@/lib/utils";
import { pagePreview } from "@/lib/seo";
import { acessoDe } from "@/lib/analise/pagina-server";
import { ExplicacaoMinhasPartidas } from "@/components/minhas-partidas/explicacao";
import { rotaDepoisDoLoginParaRelatorio } from "@/lib/analise/retorno-relatorio";

export const dynamic = "force-dynamic";

const CONTEUDO = "mx-auto w-full max-w-6xl space-y-6 overflow-x-clip px-4 py-6 md:px-8 md:py-8 min-[2600px]:max-w-[1500px]";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("minhasPartidas");
  // O idioma muda por cookie, sem URLs distintas para anunciar à busca.
  return pagePreview({ title: t("metaDemoTitle"), description: t("metaDemoDescription"), path: "/minhas-partidas" });
}

export default async function MinhasPartidasPage() {
  const user = await getCurrentUser();
  const acesso = await acessoDe(user?.id ?? null);
  if (acesso.estado.tipo === "desligada") notFound();
  const destino = rotaDepoisDoLoginParaRelatorio(acesso.estado);
  if (!destino) {
    return (
      <ClientShell currentRoute="/minhas-partidas" hideRightSidebar>
        <div className={cn(v2Page, CONTEUDO)}>
          <ExplicacaoMinhasPartidas estado={acesso.estado} gratisId={null} />
        </div>
      </ClientShell>
    );
  }
  redirect(destino);
}
