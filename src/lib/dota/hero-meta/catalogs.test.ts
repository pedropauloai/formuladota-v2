import { describe, expect, it } from "vitest";
import items from "@/data/dota-items.json";
import { heroAbilities } from "./catalogs";

describe("catálogos que a ficha do herói usa", () => {
  it("o catálogo de itens tem o Starforge, item novo do 7.42", () => {
    const nomes = Object.values(items as Record<string, { dname: string }>).map((i) => i.dname);
    expect(nomes).toContain("Starforge");
  });

  it("o Tinker tem as habilidades e os 8 talentos, dois por nível (10, 15, 20 e 25)", () => {
    const tinker = heroAbilities(34);
    expect(tinker?.abilities).toContain(5150); // Laser
    expect(tinker?.abilities).toContain(5153); // Rearm
    expect(tinker?.talents).toHaveLength(8);
    expect(tinker?.talents.map((t) => t.level)).toEqual([10, 10, 15, 15, 20, 20, 25, 25]);
    expect(tinker?.talents.map((t) => t.id)).toEqual([1266, 1675, 1795, 6152, 1796, 413, 7898, 1797]);
  });

  it("herói fora do catálogo volta vazio", () => {
    expect(heroAbilities(9999)).toBeNull();
  });
});
