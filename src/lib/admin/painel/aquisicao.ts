import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import { RELATORIO_ABERTO } from "@/lib/funil/paginas";
import type { Periodo } from "./periodo";

export const MARCOS_AQUISICAO = [
  { caminho: "/meta", titulo: "Chegar ao Meta", descricao: "Sessões que passaram pela página principal do Meta." },
  { caminho: "/minhas-partidas", titulo: "Conhecer o relatório", descricao: "Sessões que chegaram à demonstração pública de Minhas partidas." },
  { caminho: RELATORIO_ABERTO, titulo: "Abrir um relatório", descricao: "Sessões com sinal de abertura de um relatório próprio. Não é uma contagem de relatórios gerados." },
  { caminho: "/planos", titulo: "Consultar os planos", descricao: "Sessões que abriram Planos. Isso não significa que iniciaram a compra." },
] as const;

export async function lerMarcosAquisicao(periodo: Periodo, teste: boolean) {
  const db = createServiceClient();
  const desde = periodo.desde.toISOString();
  const ate = periodo.ate.toISOString();
  return Promise.all(MARCOS_AQUISICAO.map(async (marco) => {
    const { count, error } = await db
      .from("site_pageviews")
      .select("path", { count: "exact", head: true })
      .eq("path", marco.caminho)
      .eq("is_test", teste)
      .gte("created_at", desde)
      .lt("created_at", ate);
    return { ...marco, sessoes: error ? null : count };
  }));
}
