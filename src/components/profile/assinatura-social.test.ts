import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AssinaturaSocial } from "./assinatura-social";

describe("AssinaturaSocial", () => {
  it("sem equipamento continua sendo só o apelido", () => {
    expect(render(h(AssinaturaSocial, { nome: "Fagulha" }))).toBe("Fagulha");
  });
  it("não interpreta o apelido como marcação", () => {
    const placa = render(h(AssinaturaSocial, { nome: "<b>x</b>", acabamento: "largada" }));
    expect(placa).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(placa).not.toContain("<b>x</b>");
  });
  it("não concede selo com a placa", () => {
    const placa = render(h(AssinaturaSocial, { nome: "x", acabamento: "convergencia", entrada: 5 }));
    expect(placa).not.toContain('role="img"');
    expect(placa).not.toContain("level");
  });
  it("selo pode existir sem efeito de nome e tem alternativa localizada", () => {
    const selo = render(h(AssinaturaSocial, { nome: "x", rotuloPrimeiraFormacao: "Primeira Formação" }));
    expect(selo).toContain('aria-label="Primeira Formação"');
    expect(selo).toContain('data-fd-acabamento="natural"');
  });
  it("a entrada precisa de ação e variante certa; as listas continuam em repouso", () => {
    const teste = (acabamento: "largada" | "convergencia", entrada?: number) =>
      render(h(AssinaturaSocial, { nome: "x", acabamento, entrada }));
    expect(teste("largada", 1)).toEqual(teste("largada"));
    expect(teste("convergencia", 0)).not.toEqual(teste("convergencia"));
  });
  it("não colide os gradientes de jogadores diferentes", () => {
    const jogadores = ["X", "Y"].map((nome) => h(AssinaturaSocial, { key: nome, nome, rotuloPrimeiraFormacao: "Selo" }));
    const html = render(h("div", null, ...jogadores));
    const ids = [...html.matchAll(/<linearGradient id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(html).toContain(`url(#${id})`);
  });
});
