// Capturas públicas de Planos. As dimensões reservam espaço antes do carregamento.

export interface Captura {
  src: string;
  largura: number;
  altura: number;
  mobileSrc?: string;
}

export const CAPTURAS = {
  /** Primeiro quadro do guia em 7:33, com o Nyx em foco no replay 3D público da Liga. */
  replay: {
    src: "/planos/nyx-8876899542-453-384.webp",
    mobileSrc: "/planos/nyx-8876899542-453-256.webp",
    largura: 384,
    altura: 216,
  },
  /** O HUD real do aplicativo Windows em simulação local; fundo de partida gravada pelo FORMULADOTA. */
  overlay: { src: "/planos/overlay-app-windows.webp", largura: 640, altura: 432 },
  /** O selo Battlepass ao lado do nick, no perfil de um assinante de teste. */
  seloNoPerfil: { src: "/planos/selo-no-perfil.webp", largura: 802, altura: 236 },
  /** O bônus do mês no saldo e no extrato de Shards (/progresso) de um assinante de teste. */
  bonusNoExtrato: { src: "/planos/bonus-no-extrato.webp", largura: 1600, altura: 555 },
} as const satisfies Record<string, Captura>;
