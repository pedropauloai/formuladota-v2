// As páginas que a busca do site oferece, na ordem da barra de cima. A página atrás de chave só aparece com a chave
// ligada, para todos, inclusive o admin (a chave é autoritativa, como na barra); as do admin, só para o admin fora do
// modo de visualização. Lógica pura: o rótulo vem do messages (busca.paginas.<chave>).

import { nivel, termo } from "./texto";

export type ChavePagina =
  | "fila"
  | "sala"
  | "partidas"
  | "overlay"
  | "meta"
  | "loja"
  | "planos"
  | "shards"
  | "liga"
  | "ranking"
  | "mmr"
  | "times"
  | "torneios"
  | "subirMmr"
  | "novidades"
  | "minhasPartidas"
  | "colecao"
  | "perfil"
  | "configuracoes"
  | "conduta"
  | "adminVisaoGeral"
  | "adminLoja"
  | "adminCompras"
  | "adminAgenda"
  | "adminFila"
  | "adminBattlepass"
  | "adminEnquetes"
  | "adminSalas"
  | "adminPros"
  | "adminUsuarios"
  | "adminFichas"
  | "adminTemporadas"
  | "adminTorneios"
  | "adminLobbies"
  | "adminConduta"
  | "adminChat"
  | "adminPartidas";

/** A chave de que a página depende (o mesmo nome da prop na barra de cima). */
export type Requisito = "lojaShards" | "loja" | "sala" | "liga" | "rankedComPro" | "minhasPartidas" | "condutaLiga" | "chatGlobal";

export interface PaginaDef {
  chave: ChavePagina;
  /** null: não é endereço, é ação (Configurações abre o modal da engrenagem). */
  href: string | null;
  grupo: "site" | "admin";
  requer?: Requisito;
  /** Só para quem entrou (perfil, coleção, configurações). */
  logado?: boolean;
}

/** A página com o rótulo e os termos já no idioma de quem vê: é o que vai para a paleta, no navegador. */
export interface PaginaRotulada extends PaginaDef {
  rotulo: string;
  termos: string;
}

export interface FiltroPaginas {
  logado: boolean;
  /** Admin de verdade e fora do modo de visualização. */
  admin: boolean;
  loja: boolean;
  lojaShards: boolean;
  sala: boolean;
  liga: boolean;
  rankedComPro: boolean;
  minhasPartidas: boolean;
  condutaLiga: boolean;
  /** Chave chat_global: a moderação do chat global no admin. */
  chatGlobal: boolean;
}

const SITE: readonly PaginaDef[] = [
  { chave: "meta", href: "/meta", grupo: "site" },
  { chave: "liga", href: "/liga", grupo: "site" },
  { chave: "sala", href: "/sala", grupo: "site", requer: "sala" },
  { chave: "partidas", href: "/partidas", grupo: "site" },
  { chave: "ranking", href: "/ranking", grupo: "site" },
  { chave: "mmr", href: "/mmr", grupo: "site" },
  { chave: "overlay", href: "/overlay", grupo: "site" },
  { chave: "loja", href: "/loja", grupo: "site", requer: "loja" },
  { chave: "fila", href: "/fila", grupo: "site", requer: "loja" },
  { chave: "planos", href: "/planos", grupo: "site" },
  { chave: "shards", href: "/planos/shards", grupo: "site", requer: "lojaShards" },
  { chave: "times", href: "/times", grupo: "site", requer: "liga" },
  { chave: "torneios", href: "/torneios", grupo: "site", requer: "liga" },
  { chave: "subirMmr", href: "/ranked-com-pro", grupo: "site", requer: "rankedComPro" },
  { chave: "novidades", href: "/novidades", grupo: "site" },
  { chave: "minhasPartidas", href: "/me?tab=conta", grupo: "site", requer: "minhasPartidas", logado: true },
  { chave: "colecao", href: "/colecao", grupo: "site", logado: true },
  { chave: "perfil", href: "/me", grupo: "site", logado: true },
  { chave: "configuracoes", href: null, grupo: "site", logado: true },
  { chave: "conduta", href: "/codigo-de-conduta", grupo: "site" },
];

// O mesmo menu da coluna do admin (src/app/admin/layout.tsx), com as mesmas chaves.
const ADMIN: readonly PaginaDef[] = [
  { chave: "adminVisaoGeral", href: "/admin/dashboard", grupo: "admin" },
  { chave: "adminLoja", href: "/admin/loja", grupo: "admin" },
  { chave: "adminCompras", href: "/admin/loja/compras", grupo: "admin" },
  { chave: "adminAgenda", href: "/admin/loja/agenda", grupo: "admin" },
  { chave: "adminFila", href: "/admin/loja/fila", grupo: "admin" },
  { chave: "adminBattlepass", href: "/admin/battlepass", grupo: "admin" },
  { chave: "adminEnquetes", href: "/admin/enquetes", grupo: "admin" },
  { chave: "adminSalas", href: "/admin/salas", grupo: "admin", requer: "sala" },
  { chave: "adminPros", href: "/admin/pros", grupo: "admin", requer: "rankedComPro" },
  { chave: "adminUsuarios", href: "/admin/users", grupo: "admin" },
  { chave: "adminFichas", href: "/admin/fichas", grupo: "admin", requer: "rankedComPro" },
  { chave: "adminTemporadas", href: "/admin/temporadas", grupo: "admin" },
  { chave: "adminTorneios", href: "/admin/torneios", grupo: "admin" },
  { chave: "adminLobbies", href: "/admin/lobbies", grupo: "admin" },
  { chave: "adminConduta", href: "/admin/conduta", grupo: "admin", requer: "condutaLiga" },
  { chave: "adminChat", href: "/admin/chat", grupo: "admin", requer: "chatGlobal" },
  { chave: "adminPartidas", href: "/admin/partidas", grupo: "admin" },
];

export const TODAS_AS_PAGINAS: readonly PaginaDef[] = [...SITE, ...ADMIN];

// Os termos ("battlepass" em Planos) acham a página, mas abaixo do que casa pelo rótulo.
const ABAIXO_DO_ROTULO = 20;

/** As páginas que casam com o que se digitou, da melhor para a pior; sem nada digitado, todas na ordem da barra. */
export function filtrarPaginas<T extends { rotulo: string; termos: string }>(consulta: string, paginas: readonly T[]): T[] {
  const q = termo(consulta);
  if (!q.compacto) return [...paginas];
  return paginas
    .map((pagina) => {
      const peloRotulo = nivel(q, termo(pagina.rotulo), { sigla: true });
      const pelosTermos = nivel(q, termo(pagina.termos), { pedacoMinimo: 3 });
      return { pagina, nota: Math.max(peloRotulo, pelosTermos > 0 ? pelosTermos - ABAIXO_DO_ROTULO : 0) };
    })
    .filter((p) => p.nota > 0)
    .sort((a, b) => b.nota - a.nota)
    .map((p) => p.pagina);
}

// Não existe "flag || admin" de propósito: com a chave desligada a página some também para o admin.
export function paginasDaBusca(filtro: FiltroPaginas): PaginaDef[] {
  return TODAS_AS_PAGINAS.filter((p) => {
    if (p.grupo === "admin" && !filtro.admin) return false;
    if (p.logado && !filtro.logado) return false;
    return p.requer === undefined || filtro[p.requer];
  });
}
