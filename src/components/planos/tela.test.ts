import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CAPTURAS } from "./capturas";
import { Tela } from "./tela";

describe("capturas responsivas de Planos", () => {
  it("pré-carrega a captura principal com condições complementares", () => {
    const html = renderToStaticMarkup(createElement(Tela, { captura: CAPTURAS.relatorio, alt: "Relatório de exemplo", legenda: "Legenda real", prioridade: true }));
    expect(html.match(/rel="preload"/g)).toHaveLength(2);
    expect(html).toMatch(/media="\(width &lt; 640px\)" href="\/planos\/relatorio-formuladota-960.webp"/);
    expect(html).toMatch(/media="\(width &gt;= 640px\)" href="\/planos\/relatorio-formuladota.webp"/);
    expect(html).toMatch(/<source[^>]+srcSet="\/planos\/relatorio-formuladota-960.webp"/i);
    expect(html).toContain('alt="Relatório de exemplo"');
    expect(html).toContain('width="1520" height="1081"');
    expect(html).toContain("Legenda real");
  });

  it("preserva proporção, recorte e carregamento sob demanda no histórico", () => {
    const html = renderToStaticMarkup(createElement(Tela, { captura: CAPTURAS.minhasPartidas, alt: "Histórico", janela: "aspect-[16/15]" }));
    expect(html).not.toContain('rel="preload"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain("aspect-[16/15]");
    expect(html).toContain("object-cover object-top");
    expect(html).toContain("bg-gradient-to-t");
  });

  it("não muda as outras imagens da oferta", () => {
    const html = renderToStaticMarkup(createElement(Tela, { captura: CAPTURAS.analiseNaLive, alt: "Análise na live" }));
    expect(html).not.toContain("<picture>");
    expect(html).toContain('width="992" height="632"');
    // O SSR isolado pode emitir a URL codificada: a configuração do Next não roda aqui.
    expect(decodeURIComponent(html)).toContain("/planos/analise-na-live.webp");
  });
});
