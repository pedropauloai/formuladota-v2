import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseValveHeroNotes, parseValvePatchList } from "./valve-patches";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));

describe("lista oficial de patches da Valve", () => {
  it("traz os patches de letra com a hora certa (a OpenDota não tem o 7.42a)", () => {
    const patches = parseValvePatchList(fixture("valve-patchnoteslist.json"));
    expect(patches.slice(-2)).toEqual([
      { name: "7.42", startedAt: "2026-11-18T08:00:00.000Z" },
      { name: "7.42a", startedAt: "2026-11-24T08:00:00.000Z" },
    ]);
  });

  it("resposta fora do formato vira lista vazia", () => {
    expect(parseValvePatchList({ success: false })).toEqual([]);
    expect(parseValvePatchList(null)).toEqual([]);
    expect(parseValvePatchList({ patches: [{ patch_number: "7.40" }, { patch_timestamp: 5 }] })).toEqual([]);
  });
});

describe("notas do patch por herói, em português", () => {
  it("separa as notas do herói, dos talentos e de cada habilidade, com o recuo", () => {
    const notas = parseValveHeroNotes(fixture("valve-notas-742-pt-recorte.json"));
    const tinker = notas[34];
    expect(tinker?.map((s) => [s.kind, s.abilityId])).toEqual([
      ["hero", null],
      ["talent", null],
      ["ability", 5150],
      ["ability", 5152],
      ["ability", 1744],
      ["ability", 909],
    ]);
    expect(tinker?.[0]?.lines).toEqual([{ indent: 1, text: "Aumento da Força base (19 → 20)", info: null }]);
    expect(tinker?.[2]?.lines[0]).toEqual({
      indent: 1,
      text: "Cetro de Aghanim | Redução das reduções de vida atual e máxima (13% → 9%)",
      info: "Como parte da grande redução do poder das habilidades",
    });
    expect(tinker?.[4]?.lines.map((l) => l.indent)).toEqual([1, 2, 2, 2]);
  });

  it("herói que não mudou no patch não aparece", () => {
    const notas = parseValveHeroNotes(fixture("valve-notas-742a-pt.json"));
    expect(notas[34]).toBeUndefined();
    expect(notas[8]?.flatMap((s) => s.lines.map((l) => l.text))).toEqual([
      "Aumento do máximo de acúmulos (10 → 12)",
      "Redução do custo de mana (120 → 110)",
    ]);
  });

  it("nota vazia ou fora do formato fica de fora", () => {
    const notas = parseValveHeroNotes({
      heroes: [{ hero_id: 5, hero_notes: [{ indent_level: 1, note: "" }, { note: 3 }], abilities: [{ ability_id: 7, ability_notes: [] }] }],
    });
    expect(notas[5]).toBeUndefined();
  });
});
