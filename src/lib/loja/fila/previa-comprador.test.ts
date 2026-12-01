import { describe, expect, it } from "vitest";
import { remainingMatches } from "./model";
import { parseBuyerPreview, previewMine, previewStatement } from "./previa-comprador";

const NOW = new Date("2026-12-01T20:00:00Z");

describe("prévia de comprador da /fila", () => {
  it("só abre nas duas cenas: na fila e na vez", () => {
    expect(parseBuyerPreview("fila")).toBe("fila");
    expect(parseBuyerPreview("party")).toBe("party");
    expect(parseBuyerPreview("outra")).toBeNull();
    expect(parseBuyerPreview(undefined)).toBeNull();
    expect(parseBuyerPreview(["fila"])).toBeNull();
  });

  it("na fila: pacote de 10 com 2 jogadas, saldo de 8 e a 3ª posição", () => {
    const [entry] = previewMine("fila", NOW).entries;
    expect(entry?.state).toBe("aguardando");
    expect(entry?.position).toBe(3);
    expect(entry && remainingMatches(entry)).toBe(8);
  });

  it("na vez: a pessoa na party, com o saldo que sobra", () => {
    const [entry] = previewMine("party", NOW).entries;
    expect(entry?.state).toBe("na_party");
    expect(entry && remainingMatches(entry)).toBe(7);
  });

  it("o extrato bate com o saldo: a compra de 10 e cada partida jogada com o ID, da mais nova para a mais antiga", () => {
    for (const scene of ["fila", "party"] as const) {
      const events = previewStatement(scene, NOW);
      const played = events.filter((e) => e.kind === "jogou");
      const [entry] = previewMine(scene, NOW).entries;
      expect(played.length).toBe(entry?.played);
      expect(played.every((e) => e.kind === "jogou" && /^\d+$/.test(e.matchId ?? ""))).toBe(true);
      expect(events.at(-1)).toMatchObject({ kind: "compra", quantity: 10, cents: 12000 });
      const times = events.map((e) => Date.parse(e.at));
      expect(times).toEqual([...times].sort((a, b) => b - a));
    }
  });
});
