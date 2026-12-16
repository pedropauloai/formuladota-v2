import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ColecaoIdentidade } from "./colecao";
import { textos } from "./textos";
import { Gravura } from "./gravura";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

it.each(["pt", "en", "es"] as const)("quatro placas e oito selos, sem animar ou conceder no carregamento: %s", (idioma) => {
  const t = textos[idioma];
  const html = render(h(ColecaoIdentidade, { t }));
  expect(html.match(/data-placa=/g)).toHaveLength(4);
  expect(html.match(/data-selo=/g)).toHaveLength(8);
  expect(html).toContain(t.selo);
  expect(html).toContain(t.placa);
  expect(html).toContain(t.entrada + " · " + t.largada);
  expect(html).not.toMatch(/data-entrada=|<form|<iframe|<script|<canvas/);
  for (const grau of Object.keys(t.graus)) {
    expect(html.match(new RegExp('data-grau="' + grau + '"', 'g'))).toHaveLength(2);
  }
  const ids = Array.from(html.matchAll(/<linearGradient id="([^"]+)"/g), (m) => m[1]);
  expect(ids.length).toBeGreaterThanOrEqual(10);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(html).toContain(`url(#${id})`);
});

it.each(["formacao", "olho", "juntos", "mapa", "farol", "funcoes", "brasa", "tempo"] as const)(
  "gravura %s tem rótulo acessível e não simula nível ou medalha", (tipo) => {
    const html = render(h(Gravura, { tipo, rotulo: "Selo de exemplo" }));
    expect(html).toContain('aria-label="Selo de exemplo"');
    expect(html).not.toMatch(/<image|level|rank|href=/);
  },
);
