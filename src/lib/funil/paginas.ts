// Páginas por sessão (site_pageviews): o caminho que se grava, o que conta como fila e quando a aba
// manda a página de novo. Regra pura, sem banco: o beacon, a rota /api/visita e a leitura do funil
// usam isto. Funil da home: docs/funil-da-home.md.

import { internalizePath } from "@/i18n/pathnames";

const PATH_MAX = 300;

// Chave de métrica, não uma URL de relatório nem uma prova de autorização.
export const RELATORIO_ABERTO = "/minhas-partidas/relatorio-aberto";

/** Páginas de detalhe nunca vão para o coletor global, inclusive erro e prévia. */
export function isReportDetailPath(path: string): boolean {
  return path.replace(/\/+$/, "").startsWith("/minhas-partidas/");
}

const COSMETIC_PREVIEW_PATHS = new Set([
  "/planos/moldura-previa",
  "/planos/previa-identidade",
  "/planos/previa-fundos",
  "/planos/previa-cosmeticos",
]);

/** Demonstrações não alteram a atribuição comercial nem contam como visitas a Planos. */
export function isUntrackedPreviewPath(path: string): boolean {
  return COSMETIC_PREVIEW_PATHS.has(internalizePath(path.replace(/\/+$/, "").replace(/\.html$/, "")));
}

/** Caminhos da fila da party: /party e o nome dela em espanhol. */
const QUEUE_PATHS = new Set(["/fila", "/party", "/grupo"]);

/** Chave conhecida para o Histórico; outras páginas guardam só o caminho, sem query nem âncora. */
export function pageviewPath(url: URL): string {
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  if (path === "/me" && url.searchParams.get("tab") === "conta") return "/me?tab=conta";
  return (path || "/").slice(0, PATH_MAX);
}

export function isQueuePath(path: string): boolean {
  return QUEUE_PATHS.has(path);
}

/** A aba manda cada caminho uma vez; campanha nova (utm) manda sempre, para o cookie de origem. */
export function shouldSendPageview(sentPaths: readonly string[], path: string, hasCampaign: boolean): boolean {
  return hasCampaign || !sentPaths.includes(path);
}
