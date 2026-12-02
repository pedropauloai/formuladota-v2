// Onde pôr uma bolha flutuante (dica, tooltip) em volta do gatilho: escolhe o lado que cabe (vira para o oposto
// quando o pedido não cabe) e prende na tela no outro eixo. A bolha sempre aparece inteira (Pedro 2026-07-02:
// "nunca expandir pro lado errado"). Usado pelo Tooltip e pelas dicas de item, herói e habilidade.

export type Side = "top" | "bottom" | "left" | "right";
export type Align = "start" | "center" | "end";

export interface FloatingPos {
  x: number;
  y: number;
  /** O lado que ficou de verdade (pode ser o oposto do pedido). */
  side: Side;
}

export const FLOATING_GAP = 6;
const VIEWPORT_PAD = 8;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Onde a bolha mora: na tela cheia do navegador só o elemento em tela cheia aparece, e a bolha vai para dentro dele. */
export function floatingRoot(doc: Pick<Document, "fullscreenElement" | "body">): Element {
  return doc.fullscreenElement ?? doc.body;
}

type Caixa = Pick<DOMRect, "left" | "top" | "right" | "bottom" | "width" | "height">;

/** Posição final (left/top absolutos, sem transform) para uma bolha de largura bw e altura bh. */
export function computePos(
  rect: Caixa,
  bw: number,
  bh: number,
  side: Side,
  align: Align,
  gap = FLOATING_GAP,
  tela: { w: number; h: number } = { w: window.innerWidth, h: window.innerHeight },
): FloatingPos {
  const vw = tela.w;
  const vh = tela.h;

  if (side === "left" || side === "right") {
    const fitsRight = rect.right + gap + bw <= vw - VIEWPORT_PAD;
    const fitsLeft = rect.left - gap - bw >= VIEWPORT_PAD;
    // Mantém o lado pedido se couber; senão vira pro oposto; senão pro que tem mais espaço.
    const useLeft = side === "left" ? fitsLeft || !fitsRight : !(fitsRight || !fitsLeft);
    const x = useLeft ? rect.left - gap - bw : rect.right + gap;
    const yRaw = align === "start" ? rect.top : align === "end" ? rect.bottom - bh : rect.top + rect.height / 2 - bh / 2;
    return { x: clamp(x, VIEWPORT_PAD, vw - VIEWPORT_PAD - bw), y: clamp(yRaw, VIEWPORT_PAD, vh - VIEWPORT_PAD - bh), side: useLeft ? "left" : "right" };
  }

  const fitsTop = rect.top - gap - bh >= VIEWPORT_PAD;
  const fitsBottom = rect.bottom + gap + bh <= vh - VIEWPORT_PAD;
  const useTop = side === "top" ? fitsTop || !fitsBottom : !(fitsBottom || !fitsTop);
  const y = useTop ? rect.top - gap - bh : rect.bottom + gap;
  const xRaw = align === "start" ? rect.left : align === "end" ? rect.right - bw : rect.left + rect.width / 2 - bw / 2;
  return { x: clamp(xRaw, VIEWPORT_PAD, vw - VIEWPORT_PAD - bw), y: clamp(y, VIEWPORT_PAD, vh - VIEWPORT_PAD - bh), side: useTop ? "top" : "bottom" };
}
