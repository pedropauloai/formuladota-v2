// Onde a coluna de amigos (sobreposta, à esquerda) começa fechada: a faixa da esquerda já é da página, como os canais
// da /sala e a tabela do /meta, que ela cobriria. Abre no botão, como sempre.
const ROTAS_COM_A_ESQUERDA_OCUPADA = new Set(["/sala", "/meta"]);

export function friendsStartOpen(currentRoute: string | undefined, sidebarExpanded: boolean): boolean {
  if (currentRoute !== undefined && ROTAS_COM_A_ESQUERDA_OCUPADA.has(currentRoute)) return false;
  return sidebarExpanded;
}
