import type { EstadoAcesso } from "./acesso";

export const PAGINA_RELATORIO = "/minhas-partidas";
const HISTORICO_CONTA = "/me?tab=conta";
export const VINCULAR_STEAM_PARA_RELATORIO = "/vincular/steam?next=" + encodeURIComponent(HISTORICO_CONTA);

/** Visitante e quem ainda vai vincular ficam no contexto público do relatório. */
export function rotaDepoisDoLoginParaRelatorio(estado: EstadoAcesso): string | null {
  if (estado.tipo === "assinante" || estado.tipo === "lista") return HISTORICO_CONTA;
  if (estado.tipo === "sem_assinatura" && estado.gratis !== "sem_steam") return HISTORICO_CONTA;
  return null;
}
