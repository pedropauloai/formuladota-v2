import { createElement, type ComponentProps } from "react";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { BeneficioLive } from "./live";

describe("análise na live em Planos", () => {
  it.each([
    ["pt", pt],
    ["en", en],
    ["es", es],
  ] as const)("apresenta os três passos em %s sem expor uma partida do PPA", (locale, messages) => {
    const props: ComponentProps<typeof NextIntlClientProvider> = {
      locale,
      messages: { battlepass: messages.battlepass },
      timeZone: "America/Sao_Paulo",
      children: createElement(BeneficioLive),
    };
    const html = renderToStaticMarkup(jsx(NextIntlClientProvider, props));
    expect(html.match(/data-bp-analise-ao-vivo/g)).toHaveLength(1);
    expect(html.match(/<li\b/g)).toHaveLength(3);
    expect(html).toContain(messages.battlepass.liveText);
    expect(html).toContain(messages.battlepass.liveStep3Title);
    expect(html).not.toMatch(/analise-na-live.*webp|Tinker|9112676726/i);
  });
});
