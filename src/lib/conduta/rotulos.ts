// Nomes em português para a tela do admin (o PPA lê em português; a tela do jogador usa as traduções).

import type { Degrau, Motivo, Punicao } from "./regras";

export const ROTULO_MOTIVO: Record<Motivo, string> = {
  abandono: "Abandono",
  afk: "AFK",
  destruir_item: "Destruir item",
  entregar: "Entregar a partida",
  comunicacao_toxica: "Comunicação tóxica",
  atrapalhar: "Atrapalhar o time",
  desconexao: "Desconexão",
};

export const ROTULO_PUNICAO: Record<Punicao, string> = {
  aviso: "Aviso",
  baixa_prioridade: "Baixa prioridade",
  suspensao: "Suspensão",
  banimento: "Banimento",
};

/** "Baixa prioridade por 3 partidas", "Suspensão de 7 dias". */
export function textoDoDegrau(d: Pick<Degrau, "punicao" | "partidas" | "dias">): string {
  if (d.punicao === "baixa_prioridade") return `Baixa prioridade por ${d.partidas ?? 0} partidas`;
  if (d.punicao === "suspensao") return `Suspensão de ${d.dias ?? 0} dias`;
  return ROTULO_PUNICAO[d.punicao];
}

export const ROTULO_SAIDA: Record<number, string> = {
  1: "desconectado no fim, sem abandono",
  2: "desconectou por mais de 5 minutos",
  3: "clicou em abandonar",
  4: "AFK",
  5: "não entrou na partida",
  6: "demorou demais para entrar",
};
