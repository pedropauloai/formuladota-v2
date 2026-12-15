import type { QueueRole } from "@/app/queue/actions";

export type FindDemoRole = QueueRole;
type FindDemoState = { role: QueueRole; ativo: boolean };
type FindDemoEvent = { tipo: "iniciar" | "sair" } | { tipo: "funcao"; role: QueueRole };

// Amostra fixa: nenhum número vem da fila, e ninguém é colocado nela.
const EXEMPLO: Record<QueueRole, number> = {
  safelane: 2, midlane: 1, offlane: 2, support: 2, support_dedicated: 1,
};
export const FIND_DEMO_IDEAL = 2;

export function proximoFindDemo(estado: FindDemoState, evento: FindDemoEvent): FindDemoState {
  if (evento.tipo === "funcao") return { ...estado, role: evento.role };
  return { ...estado, ativo: evento.tipo === "iniciar" };
}

export function findDemoCount(role: QueueRole, estado: FindDemoState): number {
  return EXEMPLO[role] + Number(estado.ativo && estado.role === role);
}
