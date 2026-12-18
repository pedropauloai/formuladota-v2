import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { NewsPopover, NewsPreviewEntries, type NewsPreviewEntry } from "./top-bar-news";

vi.mock("@/i18n/navigation", () => ({ Link: "a" }));

const notes: NewsPreviewEntry[] = [
  { id: "new", title: "Primeira nota", category: "melhoria", publishedAt: "2026-12-16T21:00:00.000Z" },
  { id: "older", title: "Segunda nota", category: "correcao", publishedAt: "2026-12-15T21:00:00.000Z" },
];

describe("prévia de novidades do topo", () => {
  it.each([
    ["pt", pt, "Novidades", "Melhoria"],
    ["en", en, "What's new", "Improvement"],
    ["es", es, "Novedades", "Mejora"],
  ] as const)("mantém a navegação direta e a prévia no mesmo sino em %s", (locale, messages, label, category) => {
    const params: ComponentProps<typeof NextIntlClientProvider> = {
      locale, messages, timeZone: "UTC",
      children: [
        createElement(NewsPopover, { key: "trigger", unread: 2, entries: notes }),
        createElement(NewsPreviewEntries, { key: "list", entries: notes }),
      ],
    };
    const html = renderToStaticMarkup(createElement(NextIntlClientProvider, params));
    expect(html).toMatch(/<a[^>]*href="\/novidades"[^>]*aria-expanded="false"[^>]*aria-keyshortcuts="ArrowDown"/);
    expect(html).toContain('data-home-emblem="news"');
    expect(html).not.toContain("<button");
    expect(html).not.toContain("chevron");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("aria-controls=");
    expect(html.replaceAll("&#x27;", "'")).toContain(label);
    expect(html).toContain(category);
    expect(html).toContain('href="/novidades#nota-new"');
    expect(html.indexOf("Primeira nota")).toBeLessThan(html.indexOf("Segunda nota"));
  });
});
