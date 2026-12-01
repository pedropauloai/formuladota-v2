// Endereço do placar do site de uma partida, pelo ID da Valve (a URL canônica do placar). Módulo
// sozinho para a coluna da direita e a /partidas importarem sem levar o catálogo de heróis junto.

/** O placar próprio do site de uma partida com a galera (party_participacoes). */
export function partyMatchHref(dotaMatchId: number | string): string {
  return `/partida/historico/${dotaMatchId}`;
}
