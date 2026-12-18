import { describe, expect, it } from "vitest";
import { decemberArchive, mergeDecemberArchive } from "./december-2026";
import { changelogDay } from "./dates";

describe("arquivo editorial de dezembro", () => {
  it("tem IDs estáveis, datas de Brasília e texto em três idiomas", () => {
    const pt = decemberArchive("pt-BR");
    const en = decemberArchive("en-US");
    const es = decemberArchive("es");
    expect(pt.map(x => x.id)).toEqual(en.map(x => x.id));
    expect(pt.map(x => x.id)).toEqual(es.map(x => x.id));
    expect(new Set(pt.map(x => x.id)).size).toBe(pt.length);
    expect(pt.every(x => x.bodyMd.startsWith("- "))).toBe(true);
    expect(en[0]?.title).toBe("A dedicated Shards store and a lighter replay");
    expect(es[0]?.title).toBe("Tienda de Shards propia y repetición más ligera");
    expect(pt.map(x => changelogDay(x.publishedAt, "en-GB").slice(0, 2)))
      .toEqual(["17", "16", "15", "14", "13", "12", "10", "08", "07"]);
  });

  it("mantém posts já publicados e não duplica um ID sobreposto", () => {
    const pt = decemberArchive("pt");
    const current = { ...pt[0]!, publishedAt: "2026-12-18T01:00:00-03:00", title: "Revisão oficial" };
    const earlier = { ...pt[0]!, id: "legacy-6", publishedAt: "2026-12-06T11:00:00-03:00" };
    const merged = mergeDecemberArchive([earlier, current], pt);
    expect(merged).toHaveLength(pt.length + 1);
    expect(merged[0]).toEqual(current);
    expect(merged.at(-1)).toEqual(earlier);
    expect(merged.filter(x => x.id === current.id)).toHaveLength(1);
  });

  it("prioriza uma notificação equivalente já publicada com outro ID", () => {
    const pt = decemberArchive("pt");
    const equivalent = { ...pt[0]!, id: "database-note", publishedAt: "2026-12-18T01:45:00Z" };
    const anotherDay = { ...pt[0]!, id: "database-note-early", publishedAt: "2026-12-17T01:45:00Z" };
    const merged = mergeDecemberArchive([equivalent, anotherDay], pt);
    expect(merged).toHaveLength(pt.length + 1);
    expect(merged).toContain(equivalent);
    expect(merged).toContain(anotherDay);
    expect(merged).not.toContain(pt[0]);
  });
});
