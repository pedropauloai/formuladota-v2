import { createElement, type ComponentProps } from "react";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { BeneficioLive } from "./live";

describe("captura do pedido na live em Planos", () => {
  it.each([
    ["pt", pt, "/planos/analise-na-live.webp"],
    ["en", en, "/planos/analise-na-live-en.webp"],
    ["es", es, "/planos/analise-na-live-es.webp"],
  ] as const)("renderiza só a captura de %s sem mudar o espaço reservado", (locale, messages, arquivo) => {
    const props: ComponentProps<typeof NextIntlClientProvider> = {
      locale,
      messages: { battlepass: messages.battlepass },
      timeZone: "America/Sao_Paulo",
      children: createElement(BeneficioLive),
    };
    const html = renderToStaticMarkup(jsx(NextIntlClientProvider, props));
    const imagens = html.match(/<img\b[^>]*>/g);
    expect(imagens).toHaveLength(1);
    const img = decodeURIComponent(imagens?.[0] ?? "");
    expect(img).toContain(arquivo);
    expect(img).toContain(messages.battlepass.liveShotAlt);
    expect(img).toContain('width="992" height="632"');
    expect(img).toContain('loading="lazy"');
    expect(html).not.toContain('rel="preload"');
  });
});
