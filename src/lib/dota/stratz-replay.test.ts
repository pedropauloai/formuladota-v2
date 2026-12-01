import { describe, expect, it } from "vitest";
import { checkReplay, coverageByPlayer, coverageFailures, positionCoverage, positionTimes, type PositionCoverage } from "./stratz-replay";

// Uma partida no formato da resposta do STRATZ: 10 jogadores com posições do pré-jogo até o fim.
const SLOTS = [132, 0, 1, 2, 3, 4, 128, 129, 130, 131];
const MATCH_ID = 9112676726;

function player(slot: number, times: readonly number[]) {
  return {
    playerSlot: slot,
    heroId: slot + 1,
    playbackData: { playerUpdatePositionEvents: times.map((time) => ({ time, x: 74, y: 110 })) },
  };
}

function resposta(players = SLOTS.map((slot) => player(slot, [-89, 0, 1, 2, 3])), extra: Record<string, unknown> = {}) {
  return {
    data: {
      match: {
        id: MATCH_ID,
        durationSeconds: 3239,
        playbackData: { runeEvents: [], wardEvents: [], roshanEvents: [], buildingEvents: [] },
        players,
        ...extra,
      },
    },
  };
}

describe("checkReplay: a resposta do STRATZ serve para guardar?", () => {
  it("partida completa: resumo das posições na ordem dos slots", () => {
    const check = checkReplay(resposta(), MATCH_ID);
    expect(check.kind).toBe("completa");
    if (check.kind !== "completa") return;
    expect(check.durationSeconds).toBe(3239);
    expect(check.players.map((p) => p.player_slot)).toEqual([0, 1, 2, 3, 4, 128, 129, 130, 131, 132]);
    expect(check.players[0]).toEqual({ player_slot: 0, hero_id: 1, positions: 5 });
    expect(check.positionsTotal).toBe(50);
    expect(check.warning).toBeNull();
    expect(check.match.id).toBe(MATCH_ID);
  });

  it("o STRATZ sem a partida", () => {
    expect(checkReplay({ data: { match: null } }, MATCH_ID)).toEqual({ kind: "vazia", reason: "o STRATZ não tem a partida" });
  });

  it("reprodução já apagada: analisada, mas os jogadores vêm sem playbackData (forma vista em partida de 35 dias)", () => {
    const players = SLOTS.map((slot) => ({ playerSlot: slot, playbackData: null }));
    const apagada = { data: { match: { id: MATCH_ID, parsedDateTime: 1782775918, players } } };
    expect(checkReplay(apagada, MATCH_ID)).toEqual({ kind: "vazia", reason: "a reprodução foi apagada ou ainda está sendo montada" });
  });

  it("partida que o STRATZ nunca analisou (sem parsedDateTime, forma vista em 2 das 25 partidas)", () => {
    const players = SLOTS.map((slot) => ({ playerSlot: slot, playbackData: null }));
    const nunca = { data: { match: { id: MATCH_ID, durationSeconds: 2126, parsedDateTime: null, playbackData: null, players } } };
    expect(checkReplay(nunca, MATCH_ID)).toEqual({ kind: "vazia", reason: "o STRATZ ainda não analisou a partida" });
  });

  it("resposta de outra partida não é guardada", () => {
    expect(checkReplay(resposta(), 1)).toEqual({ kind: "vazia", reason: "o STRATZ respondeu outra partida" });
  });

  it("menos de 10 jogadores", () => {
    const nove = resposta(SLOTS.slice(1).map((slot) => player(slot, [0, 1])));
    expect(checkReplay(nove, MATCH_ID).kind).toBe("vazia");
  });

  it("um jogador sem posições", () => {
    const players = SLOTS.map((slot) => player(slot, slot === 130 ? [] : [0, 1]));
    expect(checkReplay(resposta(players), MATCH_ID)).toEqual({ kind: "vazia", reason: "faltam as posições de 1 jogador(es)" });
  });

  it("erro do GraphQL sem a reprodução: o motivo leva a mensagem", () => {
    const body = { errors: [{ message: "at most 1 may be rebuilt at a time" }], data: { match: { id: MATCH_ID, players: [] } } };
    const check = checkReplay(body, MATCH_ID);
    expect(check.kind).toBe("vazia");
    if (check.kind === "vazia") expect(check.reason).toContain("GraphQL: at most 1 may be rebuilt at a time");
  });

  it("erro do GraphQL com a reprodução completa: guarda e anota o aviso", () => {
    const body = { ...resposta(), errors: [{ message: "campo indisponível" }] };
    const check = checkReplay(body, MATCH_ID);
    expect(check.kind).toBe("completa");
    if (check.kind === "completa") expect(check.warning).toBe("campo indisponível");
  });

  it("corpo que não é objeto", () => {
    expect(checkReplay("<html>", MATCH_ID).kind).toBe("vazia");
    expect(checkReplay(null, MATCH_ID).kind).toBe("vazia");
  });
});

describe("positionTimes e positionCoverage: o critério da prova", () => {
  it("conta só os eventos com tempo, x e y", () => {
    const p = { playbackData: { playerUpdatePositionEvents: [{ time: 1, x: 2, y: 3 }, { time: 2, x: 2 }, { time: null, x: 1, y: 1 }] } };
    expect(positionTimes(p)).toEqual([1]);
    expect(positionTimes({ playbackData: null })).toEqual([]);
  });

  it("posição desde o pré-jogo: nenhum segundo falta, mesmo com o herói parado", () => {
    expect(positionCoverage([-89, -45, 100, 2000], 3000)).toEqual({ seconds: 3000, missing: 0, largestGap: 1900 });
  });

  it("primeira posição só aos 5 s: faltam os 5 primeiros segundos", () => {
    expect(positionCoverage([5, 6, 10], 20)).toEqual({ seconds: 20, missing: 5, largestGap: 10 });
  });

  it("sem posição nenhuma, falta a partida inteira", () => {
    expect(positionCoverage([], 600)).toEqual({ seconds: 600, missing: 600, largestGap: 600 });
  });

  it("posição depois do fim não conta, e o fim entra no maior intervalo", () => {
    expect(positionCoverage([0, 10, 700], 100)).toEqual({ seconds: 100, missing: 0, largestGap: 90 });
  });

  it("coverageFailures: passa com 900 posições e 5% sem posição, reprova abaixo disso", () => {
    const linha = (over: Partial<PositionCoverage> = {}): PositionCoverage => ({
      player_slot: 0, hero_id: 34, positions: 900, seconds: 1000, missing: 50, largestGap: 134, ...over,
    });
    expect(coverageFailures(SLOTS.map((slot) => linha({ player_slot: slot })))).toEqual([]);
    const ruins = [linha({ positions: 899 }), linha({ player_slot: 1, missing: 51 }), ...SLOTS.slice(2).map((slot) => linha({ player_slot: slot }))];
    expect(coverageFailures(ruins)).toEqual(["slot 0: 899 posições (mínimo 900)", "slot 1: 5.1% dos segundos sem posição (máximo 5%)"]);
    expect(coverageFailures([linha()])).toEqual(["1 jogadores em vez de 10"]);
  });

  it("coverageByPlayer: uma linha por jogador, na ordem dos slots", () => {
    const check = checkReplay(resposta(), MATCH_ID);
    if (check.kind !== "completa") throw new Error("a partida de teste devia estar completa");
    const linhas = coverageByPlayer(check.match);
    expect(linhas).toHaveLength(10);
    expect(linhas[0]).toEqual({ player_slot: 0, hero_id: 1, positions: 5, seconds: 3239, missing: 0, largestGap: 3236 });
  });
});
