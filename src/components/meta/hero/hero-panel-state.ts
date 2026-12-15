export type HeroSection = "build" | "partidas";

export function heroSectionFromHash(hash: string): HeroSection | null {
  return hash === "#build" ? "build" : hash === "#partidas" ? "partidas" : null;
}

// O hash já existe no navegador antes da primeira sincronização do contexto React.
// Consultá-lo também ao disparar o timer cobre uma navegação nesse intervalo.
export function heroAutoplayAllowed(
  hash: string,
  occluded: boolean,
  visible: boolean,
  large: boolean,
  reducedMotion: boolean,
  saveData: boolean | undefined,
  manual: boolean,
  hidden: boolean,
): boolean {
  return heroSectionFromHash(hash) === null && !occluded && visible && large && !reducedMotion &&
    !saveData && !manual && !hidden;
}
