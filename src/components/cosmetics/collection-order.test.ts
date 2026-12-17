import { describe, expect, it } from "vitest";
import { collectionGroups } from "./collection-order";
import type { CosmeticRarity, CosmeticSlot } from "@/lib/cosmetics";

const groups: readonly { slot: CosmeticSlot; items: readonly { id: string; rarity: CosmeticRarity }[] }[] = [
  { slot: "badge", items: [{ id: "selo-epico", rarity: "epico" }, { id: "selo-raro", rarity: "raro" }] },
  { slot: "frame", items: [
    { id: "legado-imortal", rarity: "imortal" }, { id: "legado-raro", rarity: "raro" },
    { id: "nova-lendaria", rarity: "lendario" }, { id: "nova-comum", rarity: "comum" },
    { id: "nova-rara", rarity: "raro" },
  ] },
  { slot: "profile_theme", items: [] },
] as const;

describe("ordem dos itens da coleção", () => {
  it("mostra tipos primeiro e mistura gerações somente dentro do mesmo tipo e raridade", () => {
    const ordered = collectionGroups(groups);
    expect(ordered.map(group => group.slot)).toEqual(["frame", "badge"]);
    expect(ordered.map(group => group.bands.map(band => band.rarity)))
      .toEqual([["comum", "raro", "lendario", "imortal"], ["raro", "epico"]]);
    expect(ordered[0]?.bands[1]?.items.map(item => item.id)).toEqual(["legado-raro", "nova-rara"]);
  });

  it("só aceita filtro de raridade dentro de um tipo", () => {
    expect(collectionGroups(groups, undefined, "raro")).toEqual(collectionGroups(groups));
    expect(collectionGroups(groups, "badge", "raro").flatMap(group => group.bands.flatMap(band => band.items)))
      .toEqual([{ id: "selo-raro", rarity: "raro" }]);
    expect(collectionGroups(groups, "badge", "comum")[0]?.bands).toEqual([]);
  });
});
