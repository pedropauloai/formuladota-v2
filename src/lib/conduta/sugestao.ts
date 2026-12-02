// O motivo que a fila do admin já deixa marcado: o que mais aparece nas denúncias e evidências pendentes do jogador.
// O PPA troca se quiser; é só o ponto de partida.

import { MOTIVOS, type Motivo } from "./regras";

export function motivoSugerido(motivos: Motivo[]): Motivo {
  if (motivos.length === 0) return "atrapalhar";
  const contagem = new Map<Motivo, number>();
  for (const m of motivos) contagem.set(m, (contagem.get(m) ?? 0) + 1);
  // MOTIVOS já está na ordem de desempate; o sort é estável.
  return [...MOTIVOS].filter((m) => contagem.has(m)).sort((a, b) => (contagem.get(b) ?? 0) - (contagem.get(a) ?? 0))[0]!;
}
