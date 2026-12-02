import { describe, expect, it } from "vitest";
import { buildWindow, weekEndMs, weekStartOf, weekStartSeconds } from "./weeks";

// A lista oficial da Valve: o 7.42 saiu numa quarta (18/11, 08:00 UTC) e o 7.42a numa terça (24/11, 08:00 UTC).
const PATCHES = [
  { name: "7.41f", startedAt: "2026-09-15T08:00:00.000Z" },
  { name: "7.42", startedAt: "2026-11-18T08:00:00.000Z" },
  { name: "7.42a", startedAt: "2026-11-24T08:00:00.000Z" },
];

describe("semana da STRATZ", () => {
  it("começa na quinta-feira, 00:00 UTC", () => {
    expect(weekStartOf(Date.parse("2026-12-02T01:00:00Z"))).toBe("2026-11-26");
    expect(weekStartOf(Date.parse("2026-11-26T00:00:00Z"))).toBe("2026-11-26");
    expect(weekStartOf(Date.parse("2026-11-25T23:59:59Z"))).toBe("2026-11-19");
  });

  it("o argumento week é o começo da semana em segundos", () => {
    expect(weekStartSeconds("2026-11-26")).toBe(1795651200);
  });

  it("acaba 7 dias depois do começo", () => {
    expect(new Date(weekEndMs("2026-11-26")).toISOString()).toBe("2026-12-03T00:00:00.000Z");
  });
});

describe("janela da build", () => {
  it("só entra semana inteira do patch atual: a da troca mistura os dois patches e fica de fora", () => {
    const w = buildWindow(PATCHES, new Date("2026-12-02T01:00:00Z"));
    expect(w).toEqual({
      patch: "7.42a",
      weeks: ["2026-11-26"],
      start: "2026-11-26",
      end: "2026-12-02",
      open: true,
      fallback: false,
    });
  });

  it("junta as semanas do patch, da mais velha para a mais nova, e a aberta diz até hoje", () => {
    const w = buildWindow(PATCHES, new Date("2026-12-12T10:00:00Z"));
    expect(w?.weeks).toEqual(["2026-11-26", "2026-12-03", "2026-12-10"]);
    expect(w?.start).toBe("2026-11-26");
    expect(w?.end).toBe("2026-12-12");
    expect(w?.open).toBe(true);
  });

  it("guarda no máximo 4 semanas, as mais novas", () => {
    const w = buildWindow(PATCHES, new Date("2027-01-10T10:00:00Z"));
    expect(w?.weeks).toEqual(["2026-12-17", "2026-12-24", "2026-12-31", "2027-01-07"]);
  });

  it("patch sem semana inteira ainda: mostra a última semana inteira do patch anterior, avisando", () => {
    const novo = [...PATCHES, { name: "7.42b", startedAt: "2026-12-08T08:00:00.000Z" }];
    const w = buildWindow(novo, new Date("2026-12-09T12:00:00Z"));
    expect(w).toEqual({
      patch: "7.42a",
      weeks: ["2026-11-26"],
      start: "2026-11-26",
      end: "2026-12-02",
      open: false,
      fallback: true,
    });
  });

  it("sem patch nenhum não há janela", () => {
    expect(buildWindow([], new Date("2026-12-02T01:00:00Z"))).toBeNull();
  });
});
