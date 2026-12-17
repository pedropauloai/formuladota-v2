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

  it("anima a fumaça em loop sem canvas e mantém uma imagem com movimento desligado", () => {
    const item = { slot: "smoke" as const, name: "Brasa", assetRef: { mid: "#a13322", hot: "#ffad65" } };
    expect(vitrine(item.slot, item.assetRef)).toMatch(/data-smoke-motion="loop"/);
    expect(vitrine(item.slot, item.assetRef)).not.toContain("<canvas");
    const staticPreview = render(h(CosmeticPreview, { item, level: 15, animate: false }));
    expect(staticPreview).toContain("--smoke-mid:#a13322");
    expect(staticPreview).not.toContain("data-smoke-motion");
  });

  it("usa o efeito contínuo só nas molduras animáveis, sem alterar as sólidas", () => {
    expect(vitrine("frame", { kind: "solid", color: "brand" })).not.toContain("data-aro-movimento");
    expect(vitrine("frame", { kind: "aro", model: "tracado" })).toContain('data-aro-movimento="loop"');
    expect(vitrine("frame", { kind: "aro", model: "raio" })).toContain('data-aro-movimento="loop"');
    expect(vitrine("frame", { kind: "none" })).not.toContain("data-aro-movimento");
  });

  it("exibe a animação nativa da placa no próprio card sem um controle separado", () => {
    const html = vitrine("name_effect", { kind: "admin-plate", modelo: "sol" });
    expect(html).toContain('data-placa-ativa="sol"');
    expect(html).toContain('data-entrada="sol"');
    expect(html).not.toContain("<button");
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
