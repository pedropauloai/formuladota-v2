// A linha do tempo que as dicas de acontecimento leem. As faixas e o minimapa da aba Gráficos registram o dado ao
// montar; a caixinha da dica (carregada à parte, no primeiro mouse) monta o texto do acontecimento a partir dele.
// Conta os usos: uma faixa que sai (herói tirado do foco) não apaga o dado do minimapa que continua na tela.

import type { TimelineData } from "./types";

interface Fonte {
  data: TimelineData;
  usos: number;
}

let fonte: Fonte | null = null;

/** Registra a linha do tempo de quem está na tela; devolve como soltar (uma vez só). */
export function registrarLinhaDoTempo(data: TimelineData): () => void {
  if (fonte?.data === data) fonte.usos += 1;
  else fonte = { data, usos: 1 };
  const registrada = fonte;
  let solta = false;
  return () => {
    if (solta) return;
    solta = true;
    registrada.usos -= 1;
    if (registrada.usos <= 0 && fonte === registrada) fonte = null;
  };
}

/** A linha do tempo da aba Gráficos aberta; null fora dela. */
export function linhaDoTempo(): TimelineData | null {
  return fonte?.data ?? null;
}
