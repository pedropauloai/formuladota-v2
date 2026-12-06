import { describe, expect, it } from "vitest";
import { eventoAnterior, momentoAlvo, parseReplayParams, proximoEvento, replayUrl } from "./replay-links";

const DATA = {
  fights: [{ start: 600 }, { start: 1200 }],
  deaths: [
    { t: 610, victim: 2 },
    { t: 900, victim: 5 },
    { t: 1210, victim: 2 },
  ],
  purchases: [
    { t: 700, player: 2 },
    { t: 800, player: 0 },
  ],
  objectives: [
    { t: 300, kind: "firstblood" },
    { t: 1500, kind: "roshan" },
    { t: 1600, kind: "building" },
  ],
};

describe("parseReplayParams", () => {
  it("lê ?t= e ?heroi=", () => {
    expect(parseReplayParams({ t: "600", heroi: "2" })).toEqual({ t: 600, heroi: 2 });
  });
  it("lê ?t= negativo: o pré-jogo é um instante válido do replay", () => {
    expect(parseReplayParams({ t: "-45", heroi: "2" })).toEqual({ t: -45, heroi: 2 });
  });
  it("ignora valor inválido sem 404", () => {
    expect(parseReplayParams({ t: "abc", heroi: "99" })).toEqual({ t: null, heroi: null });
    expect(parseReplayParams({ t: "1.5", heroi: "-1" })).toEqual({ t: null, heroi: null });
    expect(parseReplayParams({})).toEqual({ t: null, heroi: null });
  });
});

describe("replayUrl", () => {
  it("monta a página dedicada com instante e herói", () => {
    expect(replayUrl("9117037027", { t: 600, heroi: 2 })).toBe("/partida/historico/9117037027/replay?t=600&heroi=2");
    expect(replayUrl("9117037027")).toBe("/partida/historico/9117037027/replay");
  });
});

describe("momentoAlvo", () => {
  it("abre 20 s antes do erro, com piso em 0", () => {
    expect(momentoAlvo(872)).toBe(852);
    expect(momentoAlvo(10)).toBe(0);
  });
});

describe("proximoEvento / eventoAnterior", () => {
  it("a próxima luta abre 5 s antes do início", () => {
    expect(proximoEvento(DATA, 0, ["luta"])?.t).toBe(595);
    expect(proximoEvento(DATA, 595, ["luta"])?.t).toBe(1195);
  });
  it("sem evento depois, devolve null", () => {
    expect(proximoEvento(DATA, 2000, ["luta"])).toBeNull();
    expect(eventoAnterior(DATA, 100, ["luta"])).toBeNull();
  });
  it("o foco restringe morte e item ao jogador", () => {
    expect(proximoEvento(DATA, 0, ["morte"], 2)?.t).toBe(610);
    expect(proximoEvento(DATA, 610, ["morte"], 2)?.t).toBe(1210);
    expect(proximoEvento(DATA, 0, ["morte"], 5)?.t).toBe(900);
    expect(proximoEvento(DATA, 0, ["item"], 2)?.t).toBe(700);
  });
  it("roshan é um objetivo à parte", () => {
    expect(proximoEvento(DATA, 0, ["roshan"])?.t).toBe(1500);
    expect(proximoEvento(DATA, 0, ["objetivo"])?.t).toBe(300);
  });
  it("o anterior é o último antes de t", () => {
    expect(eventoAnterior(DATA, 1000, ["luta", "morte"])?.t).toBe(900);
  });
});
