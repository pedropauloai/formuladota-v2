import { describe, expect, it } from "vitest";
import { ANALISE } from "./config";
import { contaDaSteam, estadoDaRanked, idasDaRodada, listaVencida, listasDaRodada, type LinhaRanked } from "./plano";

const AGORA = Date.parse("2026-12-02T12:00:00Z");
const ha = (min: number) => new Date(AGORA - min * 60_000).toISOString();

describe("contaDaSteam", () => {
  it("tira a base da Steam do ID de 64 bits", () => {
    expect(contaDaSteam("76561199627461767")).toBe(1667196039);
  });

  it("recusa o que não é ID da Steam", () => {
    expect(contaDaSteam("abc")).toBeNull();
    expect(contaDaSteam("76561197960265728")).toBeNull();
    expect(contaDaSteam("")).toBeNull();
  });
});

describe("listaVencida", () => {
  const intervalo = ANALISE.listaCronMs;

  it("nunca pedida, ou pedida para outra conta (trocou a Steam), vence na hora", () => {
    expect(listaVencida(undefined, 1, AGORA, intervalo)).toBe(true);
    expect(listaVencida({ accountId: 2, listedAt: ha(1) }, 1, AGORA, intervalo)).toBe(true);
    expect(listaVencida({ accountId: 1, listedAt: null }, 1, AGORA, intervalo)).toBe(true);
  });

  it("vence quando passa do intervalo", () => {
    expect(listaVencida({ accountId: 1, listedAt: ha(179) }, 1, AGORA, intervalo)).toBe(false);
    expect(listaVencida({ accountId: 1, listedAt: ha(181) }, 1, AGORA, intervalo)).toBe(true);
  });
});

describe("listasDaRodada", () => {
  it("quem nunca teve a lista vem antes, depois a mais antiga, até o limite", () => {
    const assinantes = [
      { userId: "a", accountId: 1 },
      { userId: "b", accountId: 2 },
      { userId: "c", accountId: 3 },
      { userId: "d", accountId: 4 },
    ];
    const contas = new Map([
      ["a", { accountId: 1, listedAt: ha(200) }],
      ["b", { accountId: 2, listedAt: ha(400) }],
      ["c", { accountId: 3, listedAt: ha(10) }],
    ]);
    expect(listasDaRodada(assinantes, contas, AGORA, 2).map((a) => a.userId)).toEqual(["d", "b"]);
    expect(listasDaRodada(assinantes, contas, AGORA, 9).map((a) => a.userId)).toEqual(["d", "b", "a"]);
  });
});

const linha = (over: Partial<LinhaRanked> = {}): LinhaRanked => ({
  dota_match_id: 9112676726,
  start_time: "2026-11-30T21:07:01Z",
  duration_s: 3239,
  storage_path: null,
  parsed: false,
  parse_requested_at: null,
  parse_requests: 0,
  checked_at: null,
  created_at: ha(1),
  ...over,
});

describe("estadoDaRanked", () => {
  it("linha que nunca foi à OpenDota não tem estado (a primeira ida é buscar)", () => {
    expect(estadoDaRanked(linha())).toBeUndefined();
  });

  it("linha guardada vira o estado da regra do cache, com o fim da partida pela lista", () => {
    const estado = estadoDaRanked(linha({ storage_path: "9112676726.json.gz", checked_at: ha(5), parse_requests: 1, parse_requested_at: ha(5) }));
    expect(estado).toMatchObject({ matchId: 9112676726, hasData: true, parsed: false, parseRequests: 1 });
    expect(estado?.endedAtMs).toBe(Date.parse("2026-11-30T21:07:01Z") + 3239 * 1000);
  });
});

describe("idasDaRodada", () => {
  it("busca primeiro a mais nova, pula a analisada e respeita o limite", () => {
    const rows = [
      linha({ dota_match_id: 1, start_time: "2026-12-01T10:00:00Z" }),
      linha({ dota_match_id: 2, start_time: "2026-12-02T10:00:00Z" }),
      linha({ dota_match_id: 3, start_time: "2026-12-02T11:00:00Z", storage_path: "3.json.gz", parsed: true, checked_at: ha(60) }),
      linha({ dota_match_id: 4, start_time: "2026-11-30T10:00:00Z" }),
    ];
    expect(idasDaRodada(rows, AGORA, 2)).toEqual([
      { matchId: 2, action: "buscar" },
      { matchId: 1, action: "buscar" },
    ]);
  });

  it("guardada sem análise do replay e já pronta na Valve pede a análise", () => {
    const rows = [linha({ dota_match_id: 5, storage_path: "5.json.gz", checked_at: ha(30), created_at: ha(40) })];
    expect(idasDaRodada(rows, AGORA, 3)).toEqual([{ matchId: 5, action: "pedir_analise" }]);
  });
});
