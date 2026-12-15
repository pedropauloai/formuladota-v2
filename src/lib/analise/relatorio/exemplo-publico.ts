// Recorte da ranked pública que aparece em Planos. Congelado, sem consulta, sessão ou importação do replay.
export const EXEMPLO_PUBLICO_RELATORIO = {
  id: "9112676726",
  heroi: "Tinker",
  indiceReplay: 0,
  seg: 600,
  ouro: 2730,
  meta: 5000,
} as const;

/** Contexto fixo da demonstração, sem aceitar um destino fornecido pela URL. */
export function voltaDoReplayDaAmostra(id: string, origem: string | string[] | undefined): string | null {
  return id === EXEMPLO_PUBLICO_RELATORIO.id && origem === "amostra" ? "/minhas-partidas" : null;
}
