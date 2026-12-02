// O que o mouse em cima da linha do tempo faz (pedido do PPA, 02/12/2026: clicar num instante pausa ali): tocando,
// nada; com o instante travado pelo clique, só a linha-fantasma de onde o mouse está; solto, o mapa e o cartão seguem
// o mouse.

export type HoverMode = "nada" | "fantasma" | "previa";

export function hoverMode(playing: boolean, locked: boolean): HoverMode {
  if (playing) return "nada";
  return locked ? "fantasma" : "previa";
}
