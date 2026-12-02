import { beforeEach, describe, expect, it, vi } from "vitest";
import { StratzError } from "./stratz-fetch";

// A rodada do cron com o banco, o bucket e o STRATZ de mentira: o que ela busca, o que guarda e quando falha.
const h = vi.hoisted(() => {
  const state = {
    registered: [] as { dota_match_id: number | null; played_at: string }[],
    rows: [] as Record<string, unknown>[],
    upserts: [] as Record<string, unknown>[],
    uploads: [] as { bucket: string; path: string; bytes: Uint8Array<ArrayBuffer>; options: Record<string, unknown> }[],
    ranges: [] as [number, number][],
    failUpload: false,
    failWrite: false,
  };
  const env: { STRATZ_API_KEY?: string } = {};
  const client = {
    from: (table: string) => {
      if (table === "party_participacoes") {
        const query = {
          select: () => query,
          eq: () => query,
          not: () => query,
          gte: () => query,
          order: () => query,
          range: async (from: number, to: number) => {
            state.ranges.push([from, to]);
            return { data: state.registered.slice(from, to + 1), error: null };
          },
        };
        return query;
      }
      return {
        select: () => ({ gte: async () => ({ data: state.rows, error: null }) }),
        upsert: async (row: Record<string, unknown>) => {
          state.upserts.push(row);
          return { error: state.failWrite ? { message: "banco fora do ar" } : null };
        },
      };
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string, bytes: Uint8Array<ArrayBuffer>, options: Record<string, unknown>) => {
          state.uploads.push({ bucket, path, bytes, options });
          return state.failUpload ? { data: null, error: { message: "armazenamento fora do ar" } } : { data: { path }, error: null };
        },
      }),
    },
  };
  return { state, env, client, fetch: vi.fn() };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ serverEnv: h.env }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => h.client }));
vi.mock("./stratz-fetch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./stratz-fetch")>()),
  fetchStratzReplay: h.fetch,
}));

const { refreshStratzReplays } = await import("./stratz-replay-server");
const { readReplayFile } = await import("./stratz-replay-file");

const NOW = new Date("2026-12-01T22:00:00Z");
const ONTEM = 9112676726;
const ANTIGA = 9092187022;
const SLOTS = [0, 1, 2, 3, 4, 128, 129, 130, 131, 132];
const horasAtras = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();

function stratz(matchId: number) {
  const positions = [{ time: -60, x: 70, y: 70 }, { time: 0, x: 72, y: 70 }, { time: 1, x: 74, y: 72 }];
  return {
    data: {
      match: {
        id: matchId,
        durationSeconds: 2400,
        winRates: [0.5, 0.6],
        playbackData: { runeEvents: [], wardEvents: [], roshanEvents: [], buildingEvents: [] },
        players: SLOTS.map((slot) => ({ playerSlot: slot, heroId: slot + 1, playbackData: { playerUpdatePositionEvents: positions } })),
      },
    },
  };
}

beforeEach(() => {
  h.state.registered = [
    { dota_match_id: ONTEM, played_at: horasAtras(24) },
    { dota_match_id: ANTIGA, played_at: horasAtras(16 * 24) },
    { dota_match_id: ANTIGA, played_at: horasAtras(16 * 24) },
  ];
  h.state.rows = [];
  h.state.upserts = [];
  h.state.uploads = [];
  h.state.ranges = [];
  h.state.failUpload = false;
  h.state.failWrite = false;
  h.env.STRATZ_API_KEY = "chave-de-teste";
  h.fetch.mockReset();
});

describe("rodada do cron da reprodução do STRATZ", () => {
  it("guarda a partida que o STRATZ apaga primeiro: gzip no bucket privado e o resumo na linha", async () => {
    h.fetch.mockResolvedValue(stratz(ANTIGA));
    const round = await refreshStratzReplays(NOW);
    expect(round).toEqual({ partida: ANTIGA, idas: 1, guardadas: 1, vazias: 0, falhas: 0, recusas: 0, desistencias: 0, semChave: false, motivo: null });
    // O limite de 20 s da chamada deixa a rodada caber nos 30 s do cron.
    expect(h.fetch.mock.calls).toEqual([["chave-de-teste", ANTIGA, 20_000]]);
    const upload = h.state.uploads[0];
    expect(upload).toMatchObject({ bucket: "stratz-reproducao", path: `${ANTIGA}.json.gz`, options: { contentType: "application/gzip", upsert: true } });
    const file = await readReplayFile(upload!.bytes);
    expect(file?.match.id).toBe(ANTIGA);
    expect(file?.fetchedAt).toBe(NOW.toISOString());
    expect(h.state.upserts).toHaveLength(1);
    expect(h.state.upserts[0]).toMatchObject({
      dota_match_id: ANTIGA,
      attempts: 1,
      fetched_at: NOW.toISOString(),
      storage_path: `${ANTIGA}.json.gz`,
      gzip_bytes: upload!.bytes.byteLength,
      duration_seconds: 2400,
      positions_total: 30,
      last_error: null,
    });
    expect(h.state.upserts[0]?.positions).toHaveLength(10);
  });

  it("STRATZ sem a reprodução: nenhum arquivo, a ida conta e o motivo fica na linha", async () => {
    h.fetch.mockResolvedValue({ data: { match: null } });
    const round = await refreshStratzReplays(NOW);
    expect(round).toMatchObject({ idas: 1, vazias: 1, guardadas: 0, motivo: "o STRATZ não tem a partida" });
    expect(h.state.uploads).toHaveLength(0);
    expect(h.state.upserts).toEqual([{ dota_match_id: ANTIGA, attempts: 1, checked_at: NOW.toISOString(), last_error: "o STRATZ não tem a partida" }]);
  });

  it("STRATZ fora do ar: a ida conta, o motivo fica na linha e a rodada diz que falhou", async () => {
    h.fetch.mockRejectedValue(new StratzError("STRATZ respondeu 503", 503));
    const round = await refreshStratzReplays(NOW);
    expect(round).toMatchObject({ idas: 1, falhas: 1, motivo: "STRATZ respondeu 503" });
    expect(h.state.upserts[0]).toMatchObject({ dota_match_id: ANTIGA, attempts: 1, last_error: "STRATZ respondeu 503" });
  });

  it("403 de passagem: o motivo fica na linha e a rodada não vira falha da tarefa", async () => {
    h.fetch.mockRejectedValue(new StratzError("STRATZ respondeu 403 (cf-mitigated: challenge)", 403));
    const round = await refreshStratzReplays(NOW);
    expect(round).toMatchObject({ idas: 1, falhas: 0, recusas: 1 });
    expect(h.state.upserts[0]).toMatchObject({ dota_match_id: ANTIGA, attempts: 1, last_error: "STRATZ respondeu 403 (cf-mitigated: challenge)" });
  });

  it("arquivo que não subiu: a partida não fica marcada como guardada", async () => {
    h.fetch.mockResolvedValue(stratz(ANTIGA));
    h.state.failUpload = true;
    const round = await refreshStratzReplays(NOW);
    expect(round).toMatchObject({ falhas: 1, guardadas: 0 });
    expect(h.state.upserts[0]).toEqual({
      dota_match_id: ANTIGA,
      attempts: 1,
      checked_at: NOW.toISOString(),
      last_error: "guardar o arquivo falhou: armazenamento fora do ar",
    });
  });

  it("sem a chave no servidor: não chama o STRATZ nem gasta tentativa", async () => {
    delete h.env.STRATZ_API_KEY;
    const round = await refreshStratzReplays(NOW);
    expect(round).toMatchObject({ idas: 0, semChave: true });
    expect(h.fetch).not.toHaveBeenCalled();
    expect(h.state.upserts).toHaveLength(0);
  });

  it("banco fora do ar: a rodada lança", async () => {
    h.fetch.mockResolvedValue(stratz(ANTIGA));
    h.state.failWrite = true;
    await expect(refreshStratzReplays(NOW)).rejects.toThrow("gravar o estado da reprodução falhou: banco fora do ar");
  });

  it("guardada e recente ficam de fora; a de mais de 35 dias vira desistência sem chamar o STRATZ", async () => {
    h.state.registered = [
      { dota_match_id: 8_999_999_999, played_at: horasAtras(40 * 24) },
      { dota_match_id: ANTIGA, played_at: horasAtras(16 * 24) },
      { dota_match_id: ONTEM, played_at: horasAtras(0.5) },
    ];
    h.state.rows = [{ dota_match_id: ANTIGA, attempts: 1, checked_at: horasAtras(15 * 24), fetched_at: horasAtras(15 * 24), gave_up_at: null }];
    const round = await refreshStratzReplays(NOW);
    expect(h.fetch).not.toHaveBeenCalled();
    expect(round).toMatchObject({ idas: 0, desistencias: 1 });
    expect(h.state.upserts).toEqual([
      { dota_match_id: 8_999_999_999, last_error: "a partida passou de 35 dias, e o STRATZ já apagou a reprodução", gave_up_at: NOW.toISOString() },
    ]);
  });

  it("lê as partidas registradas em páginas de 1000 linhas", async () => {
    h.state.registered = [
      ...Array.from({ length: 1000 }, () => ({ dota_match_id: ONTEM, played_at: horasAtras(24) })),
      { dota_match_id: ANTIGA, played_at: horasAtras(48) },
    ];
    h.fetch.mockResolvedValue({ data: { match: null } });
    await refreshStratzReplays(NOW);
    expect(h.state.ranges).toEqual([[0, 999], [1000, 1999]]);
    expect(h.fetch.mock.calls[0]?.[1]).toBe(ANTIGA);
  });
});
