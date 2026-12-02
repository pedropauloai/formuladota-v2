// As capturas de tela reais da /liga (public/liga, WebP), tiradas no servidor local por scripts/liga/capturas.mjs.
// O tamanho de cada uma é o do arquivo: o next/image reserva o espaço e a página não pula ao carregar.

export interface Captura {
  src: string;
  largura: number;
  altura: number;
}

export const CAPTURAS = {
  /** O aviso de partida encontrada do site, com jogadores de exemplo numa proposta que o roteiro cria e apaga. */
  partidaEncontrada: { src: "/liga/partida-encontrada.webp", largura: 1424, altura: 1208 },
  /** A sala de uma partida da liga de 05/07/2026 (horário de Brasília), só os dois times. */
  sala: { src: "/liga/sala.webp", largura: 1600, altura: 819 },
  /** A visão geral do placar de uma partida com a galera do PPA. */
  placar: { src: "/liga/placar.webp", largura: 1600, altura: 843 },
  /** A aba Gráficos da mesma partida, com o minimapa. */
  graficos: { src: "/liga/graficos.webp", largura: 1600, altura: 758 },
  /** A aba MMR da mesma partida da liga: o ganho e a perda de cada um, com o desempenho. */
  mmr: { src: "/liga/mmr.webp", largura: 1600, altura: 691 },
} as const satisfies Record<string, Captura>;

/** A partida com a galera das capturas do placar: o link "abrir o placar" leva a ela. */
export const PARTIDA_DO_PLACAR = { dotaMatchId: "9112644603", data: "2026-11-30" } as const;

/** A partida da liga das capturas da sala e do MMR. */
export const PARTIDA_DA_LIGA = { dotaMatchId: "8883379496", data: "2026-07-05" } as const;
