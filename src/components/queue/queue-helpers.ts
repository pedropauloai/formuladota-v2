// Helpers compartilhados entre componentes de fila (queue-action-button,
// dashboard-center, etc). Centralizados pra evitar drift de mapeamento.

// mmrToDotaRank: implementação canônica em @/lib/dota/rank-badges (fonte única).
// Re-exportado aqui por compatibilidade dos imports existentes.
export { mmrToDotaRank } from "@/lib/dota/rank-badges";
