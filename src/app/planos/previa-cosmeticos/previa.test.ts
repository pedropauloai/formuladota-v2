import { createElement, type AnchorHTMLAttributes } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AtalhoCosmeticos } from "@/components/planos/atalho-cosmeticos";
import { localizePath } from "@/i18n/pathnames";
import pt from "../../../../messages/pt.json";
import en from "../../../../messages/en.json";
import es from "../../../../messages/es.json";
import PreviaCosmeticosPage, { generateMetadata } from "./page";

const locale = vi.hoisted(() => ({ current: "pt" as "pt" | "en" | "es" }));
const copy = { pt, en, es };
vi.mock("next-intl/server", () => ({
  getLocale: async () => locale.current,
  getTranslations: async (namespace: "cosmeticPreview") =>
    (key: keyof typeof pt.cosmeticPreview) => copy[locale.current][namespace][key],
}));
type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean };
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, prefetch, ...props }: LinkProps) =>
    createElement("a", { ...props, href: localizePath(href, locale.current), "data-prefetch": String(prefetch) }),
}));

describe("hub de prévias de cosméticos de Planos", () => {
  it.each([
    ["pt", "/planos"], ["en", "/plans"], ["es", "/planes"],
  ] as const)("mostra os quatro destinos e os textos em %s", async (language, base) => {
    locale.current = language;
    const msg = copy[language].cosmeticPreview;
    const html = renderToStaticMarkup(await PreviaCosmeticosPage());
    const destinations = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
    expect(destinations).toEqual([
      base,`${base}/moldura-previa`,`${base}/previa-identidade`,"/planos/previa-fundos.html",
    ]);
    expect(html).toContain('hrefLang="pt-BR"');
    expect(html).toContain(msg.title);
    expect(html).toContain(msg.lead);
    expect(html).toContain(msg.back);
    expect(html).toContain(msg.frameTitle);
    expect(html).toContain(msg.identityTitle);
    expect(html).toContain(msg.backgroundTitle);
    expect(html.includes(msg.portuguese)).toBe(language !== "pt");
    expect(html.match(/data-prefetch="false"/g)).toHaveLength(3);
    expect(html).not.toMatch(/<(form|iframe|video|script|button)\b|href="(?:https?:|\/api\/)/i);
  });

  it.each([
    ["pt", "/planos"], ["en", "/plans"], ["es", "/planes"],
  ] as const)("renderiza um único atalho localizado em %s e não pré-carrega o hub", async (language, base) => {
    locale.current = language;
    const html = renderToStaticMarkup(await AtalhoCosmeticos());
    expect(html.match(/<a\b/g)).toHaveLength(1);
    expect(html).toContain(copy[language].cosmeticPreview.shortcut);
    expect(html).toContain(`href="${base}/previa-cosmeticos"`);
    expect(html).toContain('data-prefetch="false"');
  });

  it("marca a página como noindex, nofollow e não cria canonical comercial", async () => {
    locale.current = "pt";
    const metadata = await generateMetadata();
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.title).toBe("Prévia de cosméticos | FORMULADOTA");
    expect(metadata.alternates).toBeUndefined();
  });
});
