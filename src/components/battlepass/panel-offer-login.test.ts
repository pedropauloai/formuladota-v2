import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BuyButtons } from "./panel-offer";
import type { BattlepassActions } from "./use-battlepass-actions";

vi.mock("next-intl", () => ({
  useLocale: () => "pt",
  useTranslations: () => (key: string) => key,
}));

describe("aviso de login antes de escolher como pagar", () => {
  it.each(["mensal", "anual"] as const)("descreve os dois links e mantém o plano %s", (plano) => {
    const html = renderToStaticMarkup(createElement(BuyButtons, { actions: null, plano }));
    const note = /<p id="([^"]+)"[^>]*>loginNote<\/p>/.exec(html);
    expect(note?.[1]).toBeTruthy();
    expect(html.indexOf(">loginNote</p>")).toBeLessThan(html.indexOf("data-bp-assinar-cartao"));
    const links = html.match(/<a[^>]+(?:data-bp-assinar-cartao|data-bp-pagar-pix)[^>]*>/g) ?? [];
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toContain(`aria-describedby="${note?.[1]}"`);
      const path = plano === "anual" ? "/planos?plano=anual" : "/planos";
      expect(link).toContain(`href="/login?next=${encodeURIComponent(path)}"`);
    }
  });

  it("não altera os botões da pessoa que já entrou", () => {
    const actions: BattlepassActions = {
      busy: null, error: null, refundedCents: null, startCard: vi.fn(), startPix: vi.fn(),
      cancelRenewal: vi.fn(), requestRefund: vi.fn(),
    };
    const html = renderToStaticMarkup(createElement(BuyButtons, { actions, plano: "mensal" }));
    expect(html).not.toMatch(/loginNote|aria-describedby|href="\/login/);
    expect(html).toContain('<button type="button" data-bp-assinar-cartao="mensal"');
    expect(html).toContain('<button type="button" data-bp-pagar-pix="mensal"');
    expect(actions.startCard).not.toHaveBeenCalled();
    expect(actions.startPix).not.toHaveBeenCalled();
  });
});
