import { describe, expect, it } from "vitest";
import {
  ESPERA_MAXIMA_MS,
  MAX_TENTATIVAS,
  giveUpPatch,
  nextStep,
  planRound,
  registeredFromRows,
  roundFailure,
  roundSummary,
  rowPatch,
  stateFromRow,
  waitAfter,
  type RegisteredMatch,
  type ReplayState,
  type StoredReplay,
} from "./stratz-replay-plan";

const MIN = 60_000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const NOW = Date.parse("2026-12-01T22:00:00Z");
const NOW_ISO = new Date(NOW).toISOString();

const partida = (matchId: number, endedAgoMs: number): RegisteredMatch => ({ matchId, endedAtMs: NOW - endedAgoMs });
const estado = (over: Partial<ReplayState> = {}): ReplayState => ({
  matchId: 1,
  attempts: 1,
  checkedAt: new Date(NOW - 10 * MIN).toISOString(),
  stored: false,
  gaveUp: false,
  lastError: null,
  ...over,
});
const arquivo: StoredReplay = {
  path: "1.json.gz",
  gzipBytes: 130_000,
  jsonBytes: 800_000,
  durationSeconds: 3239,
  players: [{ player_slot: 0, hero_id: 34, positions: 1054 }],
  positionsTotal: 1054,
  warning: null,
};

describe("registeredFromRows: uma entrada por partida registrada", () => {
  it("junta os jogadores da mesma partida e fica com o fim mais cedo", () => {
    const rows = [
      { dota_match_id: 10, played_at: "2026-11-30T22:00:00Z" },
      { dota_match_id: 10, played_at: "2026-11-30T21:00:00Z" },
      { dota_match_id: 11, played_at: "2026-11-29T20:00:00Z" },
      { dota_match_id: null, played_at: "2026-11-29T20:00:00Z" },
      { dota_match_id: 12, played_at: "data torta" },
    ];
    expect(registeredFromRows(rows)).toEqual([
      { matchId: 10, endedAtMs: Date.parse("2026-11-30T21:00:00Z") },
      { matchId: 11, endedAtMs: Date.parse("2026-11-29T20:00:00Z") },
    ]);
  });
});

describe("waitAfter: a espera cresce a cada ida e para no teto", () => {
  it("30 min, 1 h, 2 h, 4 h e depois 6 h", () => {
    expect([0, 1, 2, 3, 4, 5, 39].map(waitAfter)).toEqual([0, 30 * MIN, HORA, 2 * HORA, 4 * HORA, ESPERA_MAXIMA_MS, ESPERA_MAXIMA_MS]);
  });
});

describe("nextStep: o que fazer com a partida agora", () => {
  it("guardada ou desistida: nada", () => {
    expect(nextStep(partida(1, DIA), estado({ stored: true }), NOW)).toBeNull();
    expect(nextStep(partida(1, DIA), estado({ gaveUp: true }), NOW)).toBeNull();
  });

  it("espera 1 hora depois do fim da partida (o STRATZ analisa em até 1 hora)", () => {
    expect(nextStep(partida(1, 59 * MIN), undefined, NOW)).toBeNull();
    expect(nextStep(partida(1, HORA), undefined, NOW)).toEqual({ kind: "buscar" });
  });

  it("partida de mais de 35 dias: desiste sem chamar o STRATZ", () => {
    const step = nextStep(partida(1, 36 * DIA), undefined, NOW);
    expect(step).toEqual({ kind: "desistir", reason: "a partida passou de 35 dias, e o STRATZ já apagou a reprodução" });
  });

  it("depois de uma ida sem a reprodução, só volta quando a espera passou", () => {
    expect(nextStep(partida(1, 2 * HORA), estado({ attempts: 1, checkedAt: new Date(NOW - 29 * MIN).toISOString() }), NOW)).toBeNull();
    expect(nextStep(partida(1, 2 * HORA), estado({ attempts: 1, checkedAt: new Date(NOW - 30 * MIN).toISOString() }), NOW)).toEqual({ kind: "buscar" });
    expect(nextStep(partida(1, 3 * DIA), estado({ attempts: 6, checkedAt: new Date(NOW - 5 * HORA).toISOString() }), NOW)).toBeNull();
  });

  it("tentativas esgotadas sem a desistência gravada: desiste", () => {
    const step = nextStep(partida(1, 10 * DIA), estado({ attempts: MAX_TENTATIVAS, checkedAt: new Date(NOW - DIA).toISOString() }), NOW);
    expect(step).toEqual({ kind: "desistir", reason: `${MAX_TENTATIVAS} tentativas sem a reprodução` });
  });
});

describe("planRound: no máximo uma ida por rodada", () => {
  it("busca a que o STRATZ apaga primeiro e junta as desistências", () => {
    const matches = [partida(30, 2 * HORA), partida(10, 16 * DIA), partida(20, 5 * DIA), partida(99, 40 * DIA), partida(40, 10 * MIN)];
    const plan = planRound(matches, new Map(), NOW);
    expect(plan.fetch?.matchId).toBe(10);
    expect(plan.giveUp.map((g) => g.matchId)).toEqual([99]);
  });

  it("pula a guardada e a que ainda espera a vez", () => {
    const states = new Map([
      [10, estado({ matchId: 10, stored: true })],
      [20, estado({ matchId: 20, attempts: 3, checkedAt: new Date(NOW - HORA).toISOString() })],
    ]);
    const plan = planRound([partida(10, 16 * DIA), partida(20, 5 * DIA), partida(30, 2 * HORA)], states, NOW);
    expect(plan.fetch?.matchId).toBe(30);
  });

  it("nada na vez: nenhuma ida", () => {
    expect(planRound([partida(40, 10 * MIN)], new Map(), NOW)).toEqual({ fetch: null, giveUp: [] });
  });
});

describe("rowPatch e giveUpPatch: o que gravar depois da rodada", () => {
  it("guardada: arquivo, tamanhos, resumo e o motivo limpo", () => {
    expect(rowPatch(1, estado({ attempts: 2 }), { kind: "guardada", file: arquivo }, NOW_ISO)).toEqual({
      dota_match_id: 1,
      attempts: 3,
      checked_at: NOW_ISO,
      last_error: null,
      fetched_at: NOW_ISO,
      storage_path: "1.json.gz",
      gzip_bytes: 130_000,
      json_bytes: 800_000,
      duration_seconds: 3239,
      positions: arquivo.players,
      positions_total: 1054,
    });
  });

  it("vazia ou falhou: conta a ida e grava o motivo", () => {
    expect(rowPatch(1, undefined, { kind: "vazia", reason: "a reprodução ainda não está pronta" }, NOW_ISO)).toEqual({
      dota_match_id: 1,
      attempts: 1,
      checked_at: NOW_ISO,
      last_error: "a reprodução ainda não está pronta",
    });
    expect(rowPatch(1, estado({ attempts: 4 }), { kind: "falhou", error: "STRATZ respondeu 502" }, NOW_ISO)).toMatchObject({
      attempts: 5,
      last_error: "STRATZ respondeu 502",
    });
  });

  it("a última tentativa sem a reprodução grava a desistência", () => {
    const patch = rowPatch(1, estado({ attempts: MAX_TENTATIVAS - 1 }), { kind: "vazia", reason: "o STRATZ não tem a partida" }, NOW_ISO);
    expect(patch).toMatchObject({ attempts: MAX_TENTATIVAS, gave_up_at: NOW_ISO });
    expect(patch.last_error).toBe(`desistiu depois de ${MAX_TENTATIVAS} tentativas: o STRATZ não tem a partida`);
  });

  it("motivo longo é cortado para caber na coluna", () => {
    const patch = rowPatch(1, undefined, { kind: "falhou", error: "x".repeat(500) }, NOW_ISO);
    expect(patch.last_error).toHaveLength(300);
    expect(giveUpPatch(2, "y".repeat(400), NOW_ISO).last_error).toHaveLength(300);
  });

  it("stateFromRow lê a linha do banco", () => {
    const row = { dota_match_id: 7, attempts: 2, checked_at: NOW_ISO, fetched_at: null, gave_up_at: NOW_ISO, last_error: "STRATZ respondeu 403" };
    expect(stateFromRow(row)).toEqual({ matchId: 7, attempts: 2, checkedAt: NOW_ISO, stored: false, gaveUp: true, lastError: "STRATZ respondeu 403" });
  });
});

describe("roundSummary e roundFailure: a saúde da tarefa no cron", () => {
  const plan = { fetch: partida(10, 2 * HORA), giveUp: [] };

  it("guardada: tarefa ok", () => {
    const round = roundSummary(plan, { kind: "guardada", file: arquivo }, [rowPatch(10, undefined, { kind: "guardada", file: arquivo }, NOW_ISO)], true);
    expect(round).toEqual({ partida: 10, idas: 1, guardadas: 1, vazias: 0, falhas: 0, recusas: 0, desistencias: 0, semChave: false, motivo: null });
    expect(roundFailure(round)).toBeNull();
  });

  it("vazia não é falha da tarefa: o STRATZ respondeu", () => {
    const round = roundSummary(plan, { kind: "vazia", reason: "ainda não" }, [], true);
    expect(round).toMatchObject({ vazias: 1, motivo: "ainda não" });
    expect(roundFailure(round)).toBeNull();
  });

  it("STRATZ fora do ar: a tarefa falha com o motivo", () => {
    const round = roundSummary(plan, { kind: "falhou", error: "STRATZ respondeu 503" }, [], true);
    expect(roundFailure(round)).toBe("partida 10: STRATZ respondeu 503");
  });

  it("403 isolado não é falha da tarefa: a recusa vem às vezes da rede da Cloudflare e passa na próxima ida", () => {
    const anterior = estado({ matchId: 10, lastError: "o STRATZ ainda não analisou a partida" });
    const round = roundSummary(plan, { kind: "falhou", error: "STRATZ respondeu 403", status: 403 }, [], true, anterior);
    expect(round).toMatchObject({ falhas: 0, recusas: 1, motivo: "STRATZ respondeu 403" });
    expect(roundFailure(round)).toBeNull();
  });

  it("403 de novo na mesma partida vira falha da tarefa, e o aviso sai", () => {
    const anterior = estado({ matchId: 10, lastError: "STRATZ respondeu 403 (cf-mitigated: challenge)" });
    const round = roundSummary(plan, { kind: "falhou", error: "STRATZ respondeu 403", status: 403 }, [], true, anterior);
    expect(round).toMatchObject({ falhas: 1, recusas: 0 });
    expect(roundFailure(round)).toBe("partida 10: STRATZ respondeu 403");
  });

  it("sem a chave no servidor: não chama, não gasta tentativa e a tarefa falha", () => {
    const round = roundSummary(plan, null, [], false);
    expect(round).toMatchObject({ idas: 0, semChave: true });
    expect(roundFailure(round)).toContain("STRATZ_API_KEY");
  });

  it("sem partida na vez e sem a chave: nada a avisar", () => {
    const round = roundSummary({ fetch: null, giveUp: [] }, null, [], false);
    expect(round.semChave).toBe(false);
    expect(roundFailure(round)).toBeNull();
  });

  it("conta as desistências gravadas", () => {
    const patches = [giveUpPatch(99, "passou de 35 dias", NOW_ISO)];
    expect(roundSummary({ fetch: null, giveUp: [{ matchId: 99, reason: "x" }] }, null, patches, true).desistencias).toBe(1);
  });
});
