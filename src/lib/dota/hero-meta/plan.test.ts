import { describe, expect, it } from "vitest";
import { combosFromStats, markMatchups, planRecent, planRound, seedRows, type Combo, type WeekRowState } from "./plan";
import type { BuildWindow } from "./weeks";

const NOW = new Date("2026-12-02T01:00:00Z");
const WINDOW: BuildWindow = { patch: "7.42a", weeks: ["2026-11-26"], start: "2026-11-26", end: "2026-12-02", open: true, fallback: false };
const DOIS: BuildWindow = { ...WINDOW, weeks: ["2026-11-19", "2026-11-26"], start: "2026-11-19" };

const combo = (heroId: number, position = 2, extra: Partial<Combo> = {}): Combo => ({ heroId, position, pair: "di", expected: 5000, ...extra });

const row = (heroId: number, extra: Partial<WeekRowState> = {}): WeekRowState => ({
  heroId,
  position: 2,
  pair: "di",
  week: "2026-11-26",
  kind: "build",
  sample: 5000,
  refreshedAt: "2026-12-01T12:00:00Z",
  closed: false,
  requestedAt: null,
  lastAttemptAt: "2026-12-01T12:00:00Z",
  lastError: null,
  ...extra,
});

describe("quais heróis e funções valem ficha", () => {
  it("a função com 10% ou mais das partidas do herói na faixa, com as partidas esperadas por semana", () => {
    // Tinker: 9.000 no meio, 900 de carry (8%), 1.100 de suporte (10%). Período de 14 dias.
    const combos = combosFromStats(
      [
        [34, 2, 9000, 4500],
        [34, 1, 900, 400],
        [34, 4, 1100, 500],
      ],
      14,
      "di"
    );
    expect(combos).toEqual([
      { heroId: 34, position: 2, pair: "di", expected: 4500 },
      { heroId: 34, position: 4, pair: "di", expected: 550 },
    ]);
  });

  it("semeia a fila: uma linha por combinação em cada semana da janela, com as partidas esperadas", () => {
    expect(seedRows([combo(1), combo(2, 4, { pair: "la", expected: 800 })], DOIS)).toEqual([
      { hero_id: 1, position: 2, bracket: "di", week_start: "2026-11-19", kind: "build", sample: 5000 },
      { hero_id: 2, position: 4, bracket: "la", week_start: "2026-11-19", kind: "build", sample: 800 },
      { hero_id: 1, position: 2, bracket: "di", week_start: "2026-11-26", kind: "build", sample: 5000 },
      { hero_id: 2, position: 4, bracket: "la", week_start: "2026-11-26", kind: "build", sample: 800 },
    ]);
    expect(seedRows([combo(1)], null)).toEqual([]);
  });
});

describe("a rodada do cron da ficha do herói", () => {
  it("primeiro o que foi pedido numa visita e ainda não tem dado", () => {
    const plan = planRound({
      now: NOW,
      window: WINDOW,
      rows: [row(1), row(2, { refreshedAt: "2026-11-30T00:00:00Z" }), row(7, { position: 5, refreshedAt: null, requestedAt: "2026-12-02T00:59:00Z" })],
      remainingDay: 9000,
    });
    expect(plan.builds[0]).toMatchObject({ heroId: 7, position: 5, week: "2026-11-26" });
  });

  it("depois a linha nunca buscada; depois a semana aberta com mais de 24 horas", () => {
    const plan = planRound({
      now: NOW,
      window: WINDOW,
      rows: [row(1), row(2, { refreshedAt: "2026-11-30T00:00:00Z" }), row(3, { refreshedAt: null, lastAttemptAt: null })],
      remainingDay: 9000,
    });
    expect(plan.builds.map((b) => b.heroId)).toEqual([3, 2]);
    // O corte por célula de minuto sai das partidas da própria linha.
    expect(plan.builds[0]?.matchLimit).toBe(5);
  });

  it("a semana que acabou recebe uma última busca e fecha; semana fechada não busca mais", () => {
    const plan = planRound({
      now: NOW,
      window: DOIS,
      rows: [
        row(1, { week: "2026-11-19", refreshedAt: "2026-11-25T10:00:00Z" }),
        row(1),
        row(2, { week: "2026-11-19", closed: true }),
        row(2),
      ],
      remainingDay: 9000,
    });
    expect(plan.builds).toEqual([expect.objectContaining({ heroId: 1, week: "2026-11-19", final: true })]);
  });

  it("falha recente espera 10 minutos antes de tentar de novo", () => {
    const plan = planRound({
      now: NOW,
      window: WINDOW,
      rows: [row(1, { refreshedAt: "2026-11-30T00:00:00Z", lastAttemptAt: "2026-12-02T00:55:00Z", lastError: "STRATZ respondeu 403" })],
      remainingDay: 9000,
    });
    expect(plan.builds).toEqual([]);
  });

  it("no máximo 6 consultas de build por rodada", () => {
    const rows = Array.from({ length: 20 }, (_, i) => row(i + 1, { refreshedAt: null, lastAttemptAt: null }));
    expect(planRound({ now: NOW, window: WINDOW, rows, remainingDay: 9000 }).builds).toHaveLength(6);
  });

  it("freio da cota: abaixo de 3.000 chamadas no dia, só o que foi pedido numa visita", () => {
    const plan = planRound({
      now: NOW,
      window: WINDOW,
      rows: [row(9, { refreshedAt: null, requestedAt: "2026-12-02T00:00:00Z" }), row(1, { refreshedAt: null }), row(2, { refreshedAt: "2026-11-29T00:00:00Z" })],
      remainingDay: 2500,
    });
    expect(plan.builds.map((b) => b.heroId)).toEqual([9]);
    expect(plan.braked).toBe(true);
  });

  it("sem janela não busca nada", () => {
    expect(planRound({ now: NOW, window: null, rows: [row(1, { refreshedAt: null })], remainingDay: 9000 }).builds).toEqual([]);
  });
});

describe("os confrontos vão de carona", () => {
  it("na primeira busca do herói na faixa e semana em que o confronto está vencido, sem chamada a mais", () => {
    const plan = planRound({
      now: NOW,
      window: WINDOW,
      rows: [row(1, { refreshedAt: null }), row(1, { position: 3, refreshedAt: null }), row(2, { refreshedAt: null })],
      remainingDay: 9000,
    });
    const jobs = markMatchups(plan.builds, [{ ...row(2, { position: 0, kind: "matchup" }) }], NOW);
    expect(jobs.map((j) => [j.heroId, j.position, j.withMatchups])).toEqual([
      [1, 2, true],
      [1, 3, false],
      [2, 2, false],
    ]);
  });
});

describe("partidas recentes do topo na rodada", () => {
  const recente = (heroId: number, refreshedAt: string | null, extra = {}) => ({
    heroId,
    position: 2,
    refreshedAt,
    lastAttemptAt: refreshedAt,
    lastError: null,
    ...extra,
  });

  it("uma combinação por rodada: a semeada e nunca buscada primeiro, depois a mais velha com mais de 24 horas", () => {
    expect(planRecent(NOW, [recente(1, "2026-12-01T12:00:00Z"), recente(2, null)], 9000)).toEqual({ heroId: 2, position: 2 });
    expect(planRecent(NOW, [recente(1, "2026-11-30T12:00:00Z"), recente(3, "2026-11-29T12:00:00Z")], 9000)).toEqual({
      heroId: 3,
      position: 2,
    });
    expect(planRecent(NOW, [recente(1, "2026-12-01T12:00:00Z")], 9000)).toBeNull();
  });

  it("falha recente espera; com o freio da cota, nada", () => {
    expect(planRecent(NOW, [recente(1, null, { lastAttemptAt: "2026-12-02T00:58:00Z", lastError: "403" })], 9000)).toBeNull();
    expect(planRecent(NOW, [recente(1, null)], 2000)).toBeNull();
  });
});
