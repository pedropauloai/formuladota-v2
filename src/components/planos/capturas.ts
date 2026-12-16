// Capturas da /planos (public/planos, WebP). O pedido na live usa o diálogo real em ensaio local, sem envio.
// As demais usam scripts/planos/capturas.mjs, contas de teste e partidas públicas do PPA. O tamanho é o do arquivo: o
// next/image reserva o espaço e a página não pula ao carregar.

export interface Captura {
  src: string;
  largura: number;
  altura: number;
  mobileSrc?: string;
}

export const CAPTURAS = {
  /** O Relatório FORMULADOTA de uma ranked real (partida 9112676726): o cabeçalho e os erros que mais custaram. */
  relatorio: { src: "/planos/relatorio-formuladota.webp", mobileSrc: "/planos/relatorio-formuladota-960.webp", largura: 1520, altura: 1081 },
  /** O mesmo relatório: os acertos e a tarefa para a próxima partida. */
  acertosETarefa: { src: "/planos/relatorio-acertos-e-tarefa.webp", largura: 1520, altura: 719 },
  /** Minhas partidas: a tendência das 20 ranked importadas e a lista, com o placar, o relatório e o pedido na live. */
  minhasPartidas: { src: "/planos/minhas-partidas.webp", mobileSrc: "/planos/minhas-partidas-960.webp", largura: 1600, altura: 1571 },
  /** A confirmação do pedido de análise na live, aberta e fechada sem enviar. */
  analiseNaLive: { src: "/planos/analise-na-live.webp", largura: 992, altura: 632 },
  /** O HUD real do aplicativo Windows em simulação local; fundo de partida gravada pelo FORMULADOTA. */
  overlay: { src: "/planos/overlay-app-windows.webp", largura: 640, altura: 432 },
  /** O selo Battlepass ao lado do nick, no perfil de um assinante de teste. */
  seloNoPerfil: { src: "/planos/selo-no-perfil.webp", largura: 802, altura: 236 },
  /** O bônus do mês no saldo e no extrato de Shards (/progresso) de um assinante de teste. */
  bonusNoExtrato: { src: "/planos/bonus-no-extrato.webp", largura: 1600, altura: 555 },
} as const satisfies Record<string, Captura>;

/** O mesmo diálogo em cada idioma, com a partida pública usada na demonstração. */
export function capturaDaLive(locale: string): Captura {
  const base = CAPTURAS.analiseNaLive;
  if (locale !== "en" && locale !== "es") return base;
  return { ...base, src: `/planos/analise-na-live-${locale}.webp` };
}
