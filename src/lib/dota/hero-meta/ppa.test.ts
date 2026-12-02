import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePpaMatches, ppaBuilds, ppaMatchesQuery } from "./ppa";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8"));
const CONTA = 1123609219;
// Começo do 7.42a na lista da Valve.
const DESDE = Date.parse("2026-11-24T08:00:00Z") / 1000;

describe("Build do PPA, tirada das partidas das contas dele", () => {
  const partidas = parsePpaMatches(fixture("stratz-ppa-conta.json"), CONTA);

  it("pede as partidas da conta desde o começo do patch", () => {
    const q = ppaMatchesQuery(CONTA, DESDE);
    expect(q).toContain(`player(steamAccountId: ${CONTA})`);
    expect(q).toContain(`startDateTime: ${DESDE}`);
    expect(q).toContain(`players(steamAccountId: ${CONTA})`);
  });

  it("deixa o Turbo de fora", () => {
    expect(partidas.length).toBeGreaterThan(0);
    expect(partidas.every((m) => m.heroId > 0)).toBe(true);
    // A conta tem 18 partidas de Tinker no patch, uma delas de Turbo.
    const tinker = partidas.filter((m) => m.heroId === 34);
    expect(tinker).toHaveLength(17);
  });

  it("junta por herói: partidas, vitórias, funções e os itens que ele compra na maioria, pelo minuto mediano", () => {
    const builds = ppaBuilds(partidas, DESDE);
    const tinker = builds["34"];
    expect(tinker?.matches).toBe(17);
    expect(tinker?.wins).toBe(8);
    expect(tinker?.positions).toEqual({ "1": 3, "2": 14 });
    const itens = tinker?.items ?? [];
    expect(itens.length).toBeGreaterThan(0);
    expect(itens.every((i) => i.matches >= 9)).toBe(true); // mais da metade das 17
    expect(itens.map((i) => i.minute)).toEqual([...itens.map((i) => i.minute)].sort((a, b) => a - b));
    expect(itens.map((i) => i.itemId)).toContain(1);
  });

  it("partida de antes do patch não entra", () => {
    const depois = Date.parse("2026-12-30T00:00:00Z") / 1000;
    expect(ppaBuilds(partidas, depois)).toEqual({});
  });

  it("a sequência de habilidades que ele mais repete nos 10 primeiros pontos", () => {
    const tinker = ppaBuilds(partidas, DESDE)["34"];
    expect(tinker?.skills?.skills).toHaveLength(10);
    expect(tinker?.skills?.count).toBeGreaterThanOrEqual(2);
  });
});
