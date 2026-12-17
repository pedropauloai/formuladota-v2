// Medidas comuns da /planos (o Battlepass e a loja de Shards). Largura da /loja e da /liga: 1152 px até 2600 px de
// tela, para a coluna de amigos (sobreposta, aberta para quem está logado) não cobrir o começo.

// No eixo vertical do flex o stretch distorce o recorte. Hexágono regular com um vértice para cima: √3/2.
export const BP_HEX = "self-start aspect-[0.8660254/1]";

export const WRAP = "mx-auto w-full max-w-6xl px-4 md:px-8 min-[2600px]:max-w-[1500px]";

/** Título de seção, no condensado do cliente. */
export const SECTION_TITLE = "text-balance font-display-condensed text-[2.4rem] uppercase leading-[0.9] text-text-display md:text-[3rem]";

/** A frase de apoio embaixo do título da seção. */
export const SECTION_LEAD = "max-w-2xl font-body text-base leading-relaxed text-text-body md:text-[1.0625rem]";

/** Título de cartão dentro da seção. */
export const CARD_TITLE = "font-display-condensed text-[1.5rem] uppercase leading-[0.95] text-text-display";

/** Legenda de captura de tela. */
export const CAPTION = "font-body text-xs leading-snug text-text-faded";
