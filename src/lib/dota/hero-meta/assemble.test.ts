import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adjustedWinRate } from "../meta/scoring";
import { assembleBuild, sumBuildWeeks } from "./assemble";
import { parseBuildWeek, type BuildWeekData } from "./stratz-build";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));
const mid = parseBuildWeek(fixture("stratz-build-tinker-mid-di.json")) as BuildWeekData;
const carry = parseBuildWeek(fixture("stratz-build-tinker-carry-di.json")) as BuildWeekData;

const ids = (list: Array<{ itemId: number }>) => list.map((i) => i.itemId);

describe("soma das semanas da janela", () => {
  it("soma partidas, vitórias e cada minuto de cada item", () => {
    const soma = sumBuildWeeks([mid, mid]);
    expect(soma?.matches).toBe(mid.matches * 2);
    expect(soma?.wins).toBe(mid.wins * 2);
    const blink = soma?.items.find(([id]) => id === 1);
    const original = mid.items.find(([id]) => id === 1);
    expect(blink?.[1]).toEqual(original?.[1]);
    expect(blink?.[2]).toEqual(original?.[2].map((n) => n * 2));
    expect(soma?.talents.find(([id]) => id === 1675)?.[1]).toBe(7756 * 2);
  });

  it("sem semana nenhuma não há build", () => {
    expect(sumBuildWeeks([])).toBeNull();
  });
});

describe("montagem da build (Tinker no meio, Divino e Imortal, semana de 26/11)", () => {
  const build = assembleBuild(mid, 34);

  it("o núcleo (comprado em mais da metade) vai para a fase do minuto mediano da compra", () => {
    expect(build.low).toBe(false);
    expect(ids(build.phases.comeco.filter((i) => i.core))).toEqual([259, 1]); // Kaya aos 7, Blink aos 11
    expect(build.phases.comeco.find((i) => i.itemId === 1)?.minute).toBe(11);
    expect(ids(build.phases.meio.filter((i) => i.core))).toEqual([232, 108]); // Aether Lens aos 19, Aghanim's aos 21
  });

  it("esconde o componente que virou o item maior e os níveis repetidos do Dagon", () => {
    const todos = [...build.phases.comeco, ...build.phases.meio, ...build.phases.fim, ...build.situational];
    expect(ids(todos)).toContain(273); // Kaya and Sange
    expect(ids(todos)).not.toContain(162); // Sange, que vira Kaya and Sange
    expect(ids(todos)).toContain(104); // Dagon
    expect(ids(todos).filter((id) => [201, 202, 203, 204].includes(id))).toEqual([]);
  });

  it("vitória de quem comprou até o minuto mediano e depois, sempre ajustada à amostra", () => {
    const eul = [...build.phases.fim, ...build.phases.meio].find((i) => i.itemId === 100);
    const blink = mid.items.find(([id]) => id === 1);
    const meanPct = (mid.wins / mid.matches) * 100;
    const cedo = { n: 0, w: 0 };
    blink?.[1].forEach((m, i) => {
      if (m <= 11) {
        cedo.n += blink[2][i] ?? 0;
        cedo.w += blink[3][i] ?? 0;
      }
    });
    const blinkStat = build.phases.comeco.find((i) => i.itemId === 1);
    expect(blinkStat?.early?.matches).toBe(cedo.n);
    expect(blinkStat?.early?.winRate).toBeCloseTo(adjustedWinRate(cedo.w, cedo.n, meanPct), 6);
    expect(eul?.late?.winRate).not.toBeNull();
  });

  it("botas ficam na linha delas; o Tinker quase não compra, e a linha fica vazia", () => {
    expect(build.boots).toEqual([]);
  });

  it("itens iniciais comprados em 20% ou mais, com a quantidade", () => {
    expect(build.starting.map((s) => [s.itemId, s.count])).toEqual([
      [16, 1],
      [44, 1],
      [237, 1],
      [42, 1],
    ]);
  });

  it("talentos por nível, com a escolha e o selo só de mais escolhido; talento sem dado fica sem número", () => {
    const nivel10 = build.talents.find((t) => t.level === 10);
    expect(nivel10?.talents.map((t) => [t.id, t.matches, t.top])).toEqual([
      [1675, 7756, true], // esquerda no jogo
      [1266, 430, false], // direita no jogo
    ]);
    expect(nivel10?.talents.find(t => t.id === 1675)?.winRate).toBeCloseTo(adjustedWinRate(3804, 7756, (mid.wins / mid.matches) * 100), 6);
    const nivel15 = build.talents.find((t) => t.level === 15);
    expect(nivel15?.talents.find(t => t.id === 1795)).toMatchObject({ id: 1795, matches: 0, share: null, winRate: null, top: false });
  });

  it("ordem de maximizar e primeiro ponto pelo nível mediano", () => {
    expect(build.maxOrder.map((a) => [a.abilityId, a.level])).toEqual([
      [5152, 7],
      [5150, 10],
      [1744, 15],
    ]);
    expect(build.firstPoint.map((a) => [a.abilityId, a.level])).toEqual([
      [5150, 1],
      [5152, 2],
      [1744, 4],
      [5153, 6],
    ]);
  });
});

describe("herói com pouca amostra (Tinker de carry: 74 partidas)", () => {
  const build = assembleBuild(carry, 34);

  it("esconde toda taxa de vitória", () => {
    expect(build.low).toBe(true);
    const itens = [...build.phases.comeco, ...build.phases.meio, ...build.phases.fim];
    expect(itens.every((i) => i.early === null && i.late === null)).toBe(true);
    expect(build.talents.flatMap((t) => t.talents).every((t) => t.winRate === null)).toBe(true);
  });

  it("mostra só o que é maioria: itens de 50% ou mais, sem situacionais", () => {
    const itens = [...build.phases.comeco, ...build.phases.meio, ...build.phases.fim];
    expect(itens.length).toBeGreaterThan(0);
    expect(itens.every((i) => i.core)).toBe(true);
    expect(build.situational).toEqual([]);
    expect(build.maxOrder.length).toBeGreaterThan(0);
  });
});
