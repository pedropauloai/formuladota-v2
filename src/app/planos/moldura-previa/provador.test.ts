import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TracadoPreview } from "./tracado-preview";
import { Aro } from "@/components/cosmetics/aro";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

describe("provador das molduras", () => {
  it("exibe quatro acabamentos com raridade em texto, sem efeito automático nem compra", () => {
    const html = render(h(TracadoPreview));
    for (const texto of ["Aço Escovado", "Maré Alta", "Traçado", "Coroa Solar", "Comum", "Raro", "Épico", "Lendário"]) {
      expect(html).toContain(texto);
    }
    expect(html).toContain("Reproduzir reflexos");
    expect(html).toMatch(/aria-pressed="true"[^>]*data-tracado-amostra="faiscas"/);
    expect(html).not.toMatch(/<canvas|<video|data-tracado-feixe|data-tracado-faisca|<form|[Cc]omprar|[Ee]quipar/);
  });

  it("põe feixe e faíscas no mesmo circuito fechado, só no destaque em movimento", () => {
    const props = { modelo: "tracado", preset: "faiscas" } as const;
    const emPausa = render(h(Aro, props));
    const animado = render(h(Aro, { ...props, ativo: true }));
    expect(emPausa).toContain("data-aro-fechado");
    expect(emPausa).not.toMatch(/data-tracado-(feixe|faisca)/);
    expect(animado.match(/data-tracado-feixe/g)).toHaveLength(2);
    expect(animado.match(/data-tracado-faisca/g)).toHaveLength(4);
    expect(animado).toMatch(/<path d="M[^"]+Z"[^>]*data-aro-fechado/);
    expect(animado).not.toMatch(/<canvas|<animate|<script/);
    const semFaiscas = render(h(Aro, { ...props, ativo: true, preset: "feixe" }));
    expect(semFaiscas).not.toContain("data-tracado-faisca");
  });
});
