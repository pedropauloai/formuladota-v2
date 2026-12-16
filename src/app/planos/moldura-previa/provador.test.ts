import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TracadoPreview } from "./tracado-preview";
import { Aro } from "@/components/cosmetics/aro";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

describe("provador das molduras", () => {
  it("exibe duas prévias por grau e separa as peças de mérito, sem efeito automático ou compra", () => {
    const html = render(h(TracadoPreview));
    for (const texto of ["Aço Escovado", "Cobre Batido", "Maré Alta", "Geada", "Traçado", "Arco Voltaico", "Coroa Solar", "Eclipse", "Comum", "Raro", "Épico", "Lendário"]) {
      expect(html).toContain(texto);
    }
    const amostras = html.split('aria-label="Escolher moldura"')[1] ?? "";
    for (const grau of ["comum", "raro", "epico", "lendario"]) {
      expect(amostras.match(new RegExp(`data-raridade="${grau}"`, "g"))).toHaveLength(2);
    }
    expect(html).toContain("Disponíveis só no provador.");
    expect(html).toContain("Por mérito");
    expect(html).toContain("Reproduzir reflexos");
    expect(html).toMatch(/aria-pressed="true"[^>]*data-tracado-amostra="faiscas"/);
    expect(html).not.toMatch(/<canvas|<video|data-tracado-feixe|data-tracado-faisca|<form|[Cc]omprar|[Ee]quipar/);
  });

  it.each(["aco", "cobre", "mare", "gelo", "tracado", "raio", "coroa", "eclipse", "mistica"] as const)(
    "mantém dois núcleos e faíscas no circuito fechado de %s em todas as intensidades", (modelo) => {
      const parado = render(h(Aro, { modelo }));
      expect(parado).toContain("data-aro-fechado");
      expect(parado).not.toMatch(/data-tracado-(feixe|faisca)|data-aro-cometa|radialGradient/);
      for (const preset of ["pulso", "feixe", "faiscas"] as const) {
        const html = render(h(Aro, { modelo, ativo: true, preset }));
        expect(html).toContain(`data-aro-intensidade="${preset}"`);
        expect(html.match(/data-tracado-feixe/g)).toHaveLength(2);
        expect(html.match(/data-tracado-faisca/g)).toHaveLength(4);
        expect(html.match(/data-aro-cometa/g)).toHaveLength(2);
        const trilho = html.match(/<path d="(M[^"]+Z)"[^>]*data-aro-fechado/)?.[1];
        expect(trilho).toBeTruthy();
        expect(html).toContain(`offset-path:path(&quot;${trilho}&quot;)`);
        expect(html).not.toMatch(/<canvas|<animate|<script/);
      }
    },
  );
});
