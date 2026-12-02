// O aviso de fila quase cheia (spec, "Aviso de fila quase cheia"): o texto do Discord e quando a barra do site ainda
// mostra o aviso. O limite de repetição mora no banco (gatilho da migration 242), que cria no máximo um aviso por
// intervalo e região.

/** Quanto tempo o aviso fica na barra do site. */
export const AVISO_VISIVEL_MS = 15 * 60_000;

export function mensagemAvisoFila(a: { jogadores: number; total: number; site: string; teste: boolean }): string {
  const faltam = Math.max(0, a.total - a.jogadores);
  const falta = faltam === 1 ? "Falta 1" : `Faltam ${faltam}`;
  // A /liga explica a liga e entra pelo Discord: quem vem do aviso sem estar logado não cai na página inicial.
  const link = `${a.site.replace(/\/+$/, "")}/liga`;
  return `${a.teste ? "[TESTE] " : ""}A fila da liga chegou a ${a.jogadores} de ${a.total}. ${falta} para sair partida: ${link}`;
}

/** Vale enquanto é recente e a fila continua entre o mínimo e a partida fechada. */
export function avisoAindaVale(a: { criadoEm: Date; jogadoresAgora: number; minimo: number; total: number }, agora: Date): boolean {
  return agora.getTime() - a.criadoEm.getTime() <= AVISO_VISIVEL_MS && a.jogadoresAgora >= a.minimo && a.jogadoresAgora < a.total;
}
