import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { additionalAdminCosmetics, ADMIN_COSMETICS, isAdminPlateModel, isAdminSealModel } from "./cosmetics-admin-catalog";

describe("catálogo de teste da Coleção", () => {
  it("tem 32 IDs estáveis e não concede posse por padrão", () => {
    expect(ADMIN_COSMETICS).toHaveLength(32);
    expect(new Set(ADMIN_COSMETICS.map((item) => item.id)).size).toBe(32);
    expect(ADMIN_COSMETICS.every((item) => item.id.startsWith("admin:") && item.requirement.kind === "locked")).toBe(true);
  });
  it("reúne molduras de verdade, cinco SVGs e toda a identidade", () => {
    const byKind = (kind: string) => ADMIN_COSMETICS.filter((item) => item.assetRef.kind === kind);
    expect(byKind("aro").map((item) => item.assetRef.model)).toEqual([
      "aco", "cobre", "mare", "gelo", "tracado", "raio", "coroa", "eclipse", "forja", "dourada", "mistica",
    ]);
    const images = byKind("image");
    expect(images).toHaveLength(5);
    expect(images.every((item) => existsSync("public" + String(item.assetRef.image)))).toBe(true);
    expect(byKind("admin-seal")).toHaveLength(8);
    expect(byKind("admin-plate")).toHaveLength(4);
    expect(byKind("admin-entry")).toHaveLength(4);
  });
  it("preserva o item real quando o visual já existe no catálogo", () => {
    const items = additionalAdminCosmetics([
      { slot: "frame", assetRef: { kind: "tracado" } },
      { slot: "frame", assetRef: { kind: "animated", color: "gold" } },
      { slot: "frame", assetRef: { kind: "aro", model: "eclipse" } },
      { slot: "profile_theme", assetRef: { kind: "image", image: "/cosmeticos/fundos/vigilia-do-rio.svg" } },
      { slot: "profile_theme", assetRef: { kind: "image", image: "/dota/backgrounds/bg-07.jpg" } },
    ], "pt");
    expect(items).toHaveLength(28);
    for (const id of ["frame-tracado", "frame-coroa", "frame-eclipse", "theme-vigilia-do-rio"]) {
      expect(items.some((item) => item.id === "admin:" + id)).toBe(false);
    }
  });
  it("localiza a identidade sem trocar IDs e recusa chaves desconhecidas", () => {
    const en = additionalAdminCosmetics([], "en");
    const es = additionalAdminCosmetics([], "es");
    expect(en.map((item) => item.id)).toEqual(ADMIN_COSMETICS.map((item) => item.id));
    expect(es.find((item) => item.id === "admin:seal-formacao")?.name).toBe("Primera Formación");
    expect(en.find((item) => item.id === "admin:entry-largada")?.name).toBe("Entrance: Launch");
    expect(isAdminPlateModel("__proto__")).toBe(false);
    expect(isAdminSealModel("toString")).toBe(false);
  });
});
