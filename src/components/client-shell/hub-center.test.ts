import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { HubCenter } from "./hub-center";

vi.mock("next-intl", () => ({
  useLocale: () => "pt",
  useTranslations: () => (key: keyof typeof pt.capa) => pt.capa[key],
}));
vi.mock("@/lib/sound/hooks", () => ({ useSound: () => () => undefined }));

describe("demonstração de relatório na capa", () => {
  it("mostra o caminho público para visitantes e logados sem trocar o link da party", () => {
    for (const isVisitor of [true, false]) {
      const html = renderToStaticMarkup(createElement(HubCenter, { isVisitor, prosOnlineCount: 0, showRelatorio: true }));
      expect(html.match(/href="\/minhas-partidas"/g)).toHaveLength(1);
      expect(html).toContain(pt.capa.reportLink);
      expect(html).toContain('href="/fila"');
      expect(html).not.toContain("utm_source=");
    }
  });

  it("não leva a uma página desligada", () => {
    const html = renderToStaticMarkup(createElement(HubCenter, { isVisitor: true, prosOnlineCount: 0 }));
    expect(html).not.toContain('href="/minhas-partidas"');
  });

  it("identifica o destino como demonstração nos três idiomas", () => {
    expect(pt.capa.reportLink).toMatch(/exemplo/);
    expect(en.capa.reportLink).toMatch(/sample/);
    expect(es.capa.reportLink).toMatch(/ejemplo/);
  });
});
