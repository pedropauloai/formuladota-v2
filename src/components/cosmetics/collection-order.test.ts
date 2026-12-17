import { describe, expect, it } from "vitest";
import { collectionBands } from "./collection-order";

const items = [
  { id: "legacy-immortal", rarity: "imortal", slot: "frame" },
  { id: "legacy-rare", rarity: "raro", slot: "frame" },
  { id: "new-legendary", rarity: "lendario", slot: "frame" },
  { id: "new-common", rarity: "comum", slot: "frame" },
  { id: "legacy-epic", rarity: "epico", slot: "badge" },
  { id: "new-rare", rarity: "raro", slot: "badge" },
] as const;

describe("ordem dos itens da coleção", () => {
  it("ordena raridades globalmente sem separar peças novas e antigas", () => {
    const groups = collectionBands(items);
    expect(groups.map(group => group.rarity)).toEqual(["comum", "raro", "epico", "lendario", "imortal"]);
    expect(groups.find(group => group.rarity === "raro")?.items.map(item => item.id)).toEqual(["legacy-rare", "new-rare"]);
    expect(groups.flatMap(group => group.items).length).toBe(items.length);
  });

  it("permite usar tipo e raridade juntos e voltar a todos", () => {
    expect(collectionBands(items, "raro").flatMap(group => group.items)).toHaveLength(2);
    expect(collectionBands(items.filter(item => item.slot === "badge"), "raro").flatMap(group => group.items))
      .toEqual([items[5]]);
    expect(collectionBands(items.filter(item => item.slot === "badge"), "comum")).toEqual([]);
    expect(collectionBands(items)).toHaveLength(5);
  });
});
