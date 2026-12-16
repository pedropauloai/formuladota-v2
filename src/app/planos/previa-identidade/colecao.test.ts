import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ColecaoIdentidade } from "./colecao";
import { textos } from "./textos";
import { Gravura } from "./gravura";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

it.each(["pt", "en", "es"] as const)("apresenta quatro placas e três selos, sem animar ou conceder no carregamento: %s", (idioma) => {
  const t = textos[idioma];
  const html = render(h(ColecaoIdentidade, { t }));
  expect(html.match(/data-placa=/g)).toHaveLength(4);
  expect(html.match(/data-selo=/g)).toHaveLength(3);
  expect(html).toContain(t.selo);
  expect(html).toContain(t.placa);
  expect(html).not.toMatch(/data-entrada=|<form|<iframe|<script|<canvas/);
});

it.each(["olho", "juntos"] as const)("gravura %s tem rótulo acessível e não simula nível ou medalha", (tipo) => {
  const html = render(h(Gravura, { tipo, rotulo: "Selo de exemplo" }));
  expect(html).toContain('aria-label="Selo de exemplo"');
  expect(html).not.toMatch(/<image|level|rank|href=/);
});
