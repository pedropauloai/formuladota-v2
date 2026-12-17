// Onde a coluna de amigos (sobreposta, à esquerda) começa fechada: a faixa da esquerda já é da página, como os canais
// da /sala, a tabela do /meta e as abas de /planos, que ela cobriria. Abre no botão, como sempre.
const ROTAS_COM_A_ESQUERDA_OCUPADA = new Set(["/sala", "/meta", "/planos"]);

export function friendsStartOpen(currentRoute: string | undefined, sidebarExpanded: boolean): boolean {
  if (currentRoute !== undefined && ROTAS_COM_A_ESQUERDA_OCUPADA.has(currentRoute)) return false;
  return sidebarExpanded;
}
