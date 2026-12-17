import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CAPTURAS } from "./capturas";
import { Tela } from "./tela";

describe("capturas responsivas de Planos", () => {
  it("pré-carrega a captura principal com condições complementares", () => {
    const html = renderToStaticMarkup(createElement(Tela, { captura: CAPTURAS.replay, alt: "Replay de exemplo", legenda: "Legenda real", prioridade: true }));
    expect(html.match(/rel="preload"/g)).toHaveLength(2);
    expect(html).toContain(`media="(width &lt; 640px)" href="${CAPTURAS.replay.mobileSrc}"`);
    expect(html).toContain(`media="(width &gt;= 640px)" href="${CAPTURAS.replay.src}"`);
    expect(html).toContain(`srcSet="${CAPTURAS.replay.mobileSrc}"`);
    expect(html).toContain('alt="Replay de exemplo"');
    expect(html).toContain('width="384" height="216"');
    expect(html).toContain("Legenda real");
  });

  it("preserva proporção, recorte e carregamento sob demanda", () => {
    const html = renderToStaticMarkup(createElement(Tela, { captura: CAPTURAS.replay, alt: "Replay", janela: "aspect-[16/15]" }));
    expect(html).not.toContain('rel="preload"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain("aspect-[16/15]");
    expect(html).toContain("object-cover object-top");
    expect(html).toContain("bg-gradient-to-t");
  });

  it("não muda as outras imagens da oferta", () => {
    const html = renderToStaticMarkup(createElement(Tela, { captura: CAPTURAS.overlay, alt: "Overlay" }));
    expect(html).not.toContain("<picture>");
    expect(html).toContain('width="640" height="432"');
    // O SSR isolado pode emitir a URL codificada: a configuração do Next não roda aqui.
    expect(decodeURIComponent(html)).toContain("/planos/overlay-app-windows.webp");
  });
});
