import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { CosmeticPreview } from "./cosmetic-card";
import { asFrameAsset, asRingAsset, type CosmeticSlot } from "@/lib/cosmetics";

vi.mock("@/actions/admin-collection", () => ({ toggleAdminCosmetic: vi.fn() }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/actions/cosmetics", () => ({
  equipCosmetic: vi.fn(),
  unequipSlot: vi.fn(),
}));

const base = { alt: "Vigia", fallback: "VG", level: 15, pct: .54 };
const quadro = (assetRef: Record<string, unknown>, size = 40) => (
  render(h(XpAvatarRing, { ...base, size, frame: asFrameAsset(assetRef) }))
);
function vitrine(slot: CosmeticSlot, assetRef: Record<string, unknown>) {
  return render(h(CosmeticPreview, { level: 15, item: { slot, name: "Exemplo", assetRef } }));
}

describe("apresentação do catálogo que já existe", () => {
  it.each([
    [{ kind: "solid", color: "brand" }, "forja"],
    [{ kind: "solid", color: "gold" }, "dourada"],
    [{ kind: "animated", color: "brand" }, "mistica"],
    [{ kind: "animated", color: "gold" }, "coroa"],
    [{ kind: "tracado" }, "tracado"],
  ] as const)("usa uma liga reconhecível em todas as superfícies para %j", (ref, nome) => {
    const perfil = quadro(ref, 72);
    const sem = quadro({ kind: "none" }, 72);
    expect(perfil).toContain(`data-aro="${nome}"`);
    expect(quadro(ref, 24)).toContain(`data-aro="${nome}"`);
    expect(vitrine("frame", ref)).toContain(`data-aro="${nome}"`);
    expect(perfil).not.toMatch(/<canvas|animate-pulse|data-aro-movimento/);
    expect(perfil.match(/<path[^>]*pathLength="1"[^>]*>/)?.[0]).toBe(sem.match(/<path[^>]*pathLength="1"[^>]*>/)?.[0]);
    expect(perfil).toMatch(/width:84px;height:84px/);
  });

  it("não substitui ausência de item, anel Clássico ou formato desconhecido", () => {
    const sem = render(h(XpAvatarRing, base));
    expect(quadro({ kind: "none" }, 44)).toBe(sem);
    expect(quadro({ kind: "future" }, 44)).toBe(sem);
    const classico = render(h(XpAvatarRing, { ...base, ringVariant: { kind: "none" } }));
    expect(classico).toBe(sem);
  });

  it("preserva o trilho, percentual e dimensão do XP ao aplicar o metal do anel", () => {
    const sem = render(h(XpAvatarRing, base));
    const dourado = { kind: "effect", effect: "ember" } as const;
    const com = render(h(XpAvatarRing, { ...base, ringVariant: asRingAsset(dourado) }));
    expect(com).toContain('data-anel-acabamento="ember"');
    expect(vitrine("ring", dourado)).toContain('data-anel-acabamento="ember"');
    expect(com).toContain('stroke-dashoffset="0.45999999999999996"');
    expect(com).toContain('width:56px;height:56px');
    const caminho = (html: string) => html.match(/<path d="([^"]+)"[^>]*pathLength="1"/)?.[1];
    expect(caminho(com)).toBe(caminho(sem));
    expect(com).not.toContain("<canvas");
  });

  it("aplica gravação aos selos existentes sem conceder um selo novo", () => {
    expect(vitrine("badge", { icon: "GraduationCap", color: "bronze" })).toContain('data-selo-colecao="doutrinado"');
    expect(vitrine("badge", { icon: "Sparkles", color: "brand" })).toContain('data-selo-colecao="mistico"');
    expect(vitrine("badge", { icon: "OutraPeça", color: "brand" })).not.toContain("data-selo-colecao");
  });
});
