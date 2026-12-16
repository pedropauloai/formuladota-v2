import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { asFrameAsset } from "@/lib/cosmetics";
import { XpAvatarRing } from "./xp-avatar-ring";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string, params?: { level?: number }) => key + (params?.level ?? "") }));

describe("moldura Traçado", () => {
  it("preserva os formatos atuais do catálogo", () => {
    expect(asFrameAsset({ kind: "solid", color: "gold" })).toEqual({ kind: "solid", color: "gold" });
    expect(asFrameAsset({ kind: "animated", color: "brand" })).toEqual({ kind: "animated", color: "brand" });
    expect(asFrameAsset({ kind: "sem-registro" })).toEqual({ kind: "none" });
    expect(asFrameAsset({ kind: "tracado" })).toEqual({ kind: "tracado" });
  });

  it.each([24, 40, 72])("acrescenta só um SVG decorativo no avatar de %d px", (size) => {
    const props = { size, alt: "Jogador de teste", fallback: "JT", level: 12, pct: 0.54 };
    const original = renderToStaticMarkup(createElement(XpAvatarRing, props));
    const moldura = renderToStaticMarkup(createElement(XpAvatarRing, { ...props, frame: { kind: "tracado" } }));
    expect(original).not.toContain("data-moldura");
    expect(moldura).toContain('data-moldura="tracado"');
    expect(moldura).toContain('aria-hidden="true" focusable="false" data-aro="tracado"');
    expect(moldura).not.toContain("<canvas");
    expect(moldura).not.toContain("animate-pulse");
    expect(moldura).not.toContain("data-tracado-reflexo");
    expect(moldura.replace(' data-avatar-cosmetico=""', "").replace(/<svg\b[^>]*data-moldura="tracado"[^>]*>.*?<\/svg>/, "")).toBe(original);
  });
  it("só desenha os traços de reflexo com a moldura e opt-in", () => {
    const props = { size: 72, alt: "Jogador de teste", fallback: "JT", level: 12, pct: 0.54 };
    const semMoldura = renderToStaticMarkup(createElement(XpAvatarRing, { ...props, tracadoReflexo: true }));
    const comReflexo = renderToStaticMarkup(createElement(XpAvatarRing, { ...props, frame: { kind: "tracado" }, tracadoReflexo: true }));
    expect(semMoldura).not.toContain("data-tracado-reflexo");
    expect(comReflexo.match(/data-tracado-reflexo/g)).toHaveLength(2);
    expect(comReflexo.match(/pathLength="100"/g)).toHaveLength(6);
    expect(comReflexo).not.toContain("<canvas");
  });

  it.each(["pulso", "feixe", "faiscas"] as const)("preset %s depende do controle de reprodução", (preset) => {
    const props = { size: 72, alt: "Jogador de teste", fallback: "JT", level: 12, pct: 0.54, frame: { kind: "tracado" } as const, tracadoPreset: preset };
    const parado = renderToStaticMarkup(createElement(XpAvatarRing, props));
    const ativo = renderToStaticMarkup(createElement(XpAvatarRing, { ...props, tracadoReflexo: true }));
    expect(parado).not.toMatch(/data-tracado-(pulso|feixe|faisca|reflexo)/);
    if (preset === "pulso") expect(ativo).toContain("data-tracado-pulso");
    expect(ativo.match(/data-tracado-feixe/g)).toHaveLength(2);
    expect(ativo.match(/data-tracado-faisca/g)).toHaveLength(4);
    expect(ativo.match(/data-aro-cometa/g)).toHaveLength(2);
    expect(ativo).not.toContain("<canvas");
  });
});
