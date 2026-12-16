import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { RegrasEPerguntas } from "./regras";

const h = vi.hoisted(() => ({ locale: "pt" as "pt" | "en" | "es" }));
vi.mock("next-intl", async (importOriginal) => {
  const api = await importOriginal<typeof import("next-intl")>();
  return {
    ...api,
    useLocale: () => h.locale,
    useTranslations: () => api.createTranslator({ locale: h.locale, messages: { pt, en, es }[h.locale], namespace: "battlepass" }),
  };
});

describe("perguntas do Battle Pass", () => {
  it.each([["pt", pt], ["en", en], ["es", es]] as const)("usa o mesmo rótulo do botão e aponta ao painel em %s", (locale, bundle) => {
    h.locale = locale;
    const html = renderToStaticMarkup(createElement(RegrasEPerguntas));
    expect(html).toContain(bundle.battlepass.faqGerenciarQ);
    expect(html).toContain(bundle.battlepass.refundCta);
    expect(html).toContain(bundle.battlepass.faqGerenciarLink);
    expect(html).toContain('href="#assinar"');
    expect(html).toContain('href="/termos"');
  });

  it.each([
    ["pt", pt, /ciclo da assinatura/i, /virada do mês/i, /fila/i],
    ["en", en, /subscription cycle/i, /calendar month/i, /queue/i],
    ["es", es, /ciclo de (tu|la) suscripción/i, /cambio de mes/i, /cola/i],
  ] as const)("explica na FAQ de %s quando o assinante pode pedir a próxima análise", (locale, bundle, ciclo, calendario, fila) => {
    h.locale = locale;
    const html = renderToStaticMarkup(createElement(RegrasEPerguntas));
    const resposta = bundle.battlepass.faqLiveA;
    expect(html).toContain(bundle.battlepass.faqLiveQ);
    expect(html).toContain(resposta);
    expect(resposta).toMatch(ciclo);
    expect(resposta).toMatch(calendario);
    expect(resposta).toMatch(fila);
    expect(resposta).toContain("12");
    expect(resposta).toContain("30");
  });
});
