import { describe, expect, it } from "vitest";
import abilities from "@/data/dota-abilities.json";
import { splitSkillSequence, TALENT_POINT_LEVELS } from "./skill-sequence";

describe("progressão do Meta", () => {
  it("não conta talento como ponto de habilidade", () => {
    const points = [5150, 5152, 5150, 5152, 5150, 5153, 5150, 5152, 5152, 5153] as const;
    expect(splitSkillSequence(34, [...points, 1266])).toEqual({
      skills: points.map(id => ({id, kind: "ability"})), talents: [{id: 1266, tier: 10}],
    });
  });
  it("preserva ordem de escolha mas usa nível da árvore, não o índice", () => {
    expect(splitSkillSequence(34, [1795, 1266, 1675]).talents).toEqual([
      {id:1795,tier:15},{id:1266,tier:10},{id:1675,tier:10},
    ]);
    expect(TALENT_POINT_LEVELS).toEqual([10,15,20,25,27,28,29,30]);
  });
  it("não confunde atributos ou ID desconhecido com talento", () => {
    const attrs = Number(Object.entries(abilities).find(([, a])=>a.name === "special_bonus_attributes")?.[0]);
    expect(splitSkillSequence(34,[attrs,999999])).toEqual({skills:[{id:attrs,kind:"attributes"},{id:999999,kind:"unknown"}],talents:[]});
  });
});
