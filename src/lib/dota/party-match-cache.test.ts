import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  IDAS_POR_RODADA,
  cacheStateFromRow,
  completeMatch,
  isParsedMatch,
  nextAction,
  planRound,
  rowPatch,
  type CacheState,
} from "./party-match-cache";

// Respostas reais do OpenDota /matches/{id} (01/12/2026): 9112676726 antes da análise do replay e
// 9112644603 depois dela (a resposta passa a trazer o campo version).
const fixture = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8")) as Record<string, unknown>;
const SEM_ANALISE = fixture("opendota-9112676726-sem-analise.json");
const ANALISADA = fixture("opendota-9112644603-analisada.json");

const MIN = 60_000;
const HORA = 60 * MIN;
const T0 = Date.parse("2026-12-01T03:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();

const estado = (over: Partial<CacheState> = {}): CacheState => ({
  matchId: 9112676726,
  hasData: true,
  endedAtMs: T0 - 20 * MIN,
  parsed: false,
  parseRequestedAt: null,
  parseRequests: 0,
  checkedAt: iso(T0),
  createdAt: iso(T0),
  ...over,
});

describe("o que a resposta do OpenDota diz", () => {
  it("a partida está analisada quando a resposta traz o campo version", () => {
    expect(isParsedMatch(ANALISADA)).toBe(true);
    expect(isParsedMatch(SEM_ANALISE)).toBe(false);
    expect(isParsedMatch(null)).toBe(false);
  });

  it("só guarda a partida pedida, com os 10 jogadores", () => {
    expect(completeMatch(SEM_ANALISE, 9112676726)).not.toBeNull();
    expect(completeMatch(SEM_ANALISE, 9112644603)).toBeNull();
    const players = SEM_ANALISE.players as unknown[];
    expect(completeMatch({ ...SEM_ANALISE, players: players.slice(0, 9) }, 9112676726)).toBeNull();
    expect(completeMatch("erro", 9112676726)).toBeNull();
  });
});

describe("estado lido do banco", () => {
  it("o fim da partida sai do start_time e da duração guardados", () => {
    const s = cacheStateFromRow({
      dota_match_id: 9112676726,
      parsed: false,
      parse_requested_at: null,
      parse_requests: 0,
      checked_at: iso(T0),
      created_at: iso(T0),
      match_id: 9112676726,
      start_time: 1796092021,
      duration: 3239,
    });
    expect(s.hasData).toBe(true);
    expect(s.endedAtMs).toBe((1796092021 + 3239) * 1000);
  });

  it("linha sem o JSON (o OpenDota ainda não tinha a partida)", () => {
    const s = cacheStateFromRow({
      dota_match_id: 9112676726,
      parsed: false,
      parse_requested_at: null,
      parse_requests: 0,
      checked_at: iso(T0),
      created_at: iso(T0),
      match_id: null,
      start_time: null,
      duration: null,
    });
    expect(s.hasData).toBe(false);
    expect(s.endedAtMs).toBeNull();
  });
});

describe("a próxima ida ao OpenDota de cada partida", () => {
  it("partida registrada que ainda não está no cache: busca o JSON", () => {
    expect(nextAction(undefined, T0)).toBe("buscar");
  });

  it("partida analisada não volta ao OpenDota", () => {
    expect(nextAction(estado({ parsed: true }), T0 + 48 * HORA)).toBeNull();
  });

  it("sem o JSON ainda: tenta de novo com a espera dobrando (2, 4, 8 minutos)", () => {
    const s = estado({ hasData: false, endedAtMs: null });
    expect(nextAction(s, T0 + 1 * MIN)).toBeNull();
    expect(nextAction(s, T0 + 2 * MIN)).toBe("buscar");
    const depois = { ...s, checkedAt: iso(T0 + 2 * MIN) };
    expect(nextAction(depois, T0 + 3 * MIN)).toBeNull();
    expect(nextAction(depois, T0 + 4 * MIN)).toBe("buscar");
    const maisDepois = { ...s, checkedAt: iso(T0 + 4 * MIN) };
    expect(nextAction(maisDepois, T0 + 7 * MIN)).toBeNull();
    expect(nextAction(maisDepois, T0 + 8 * MIN)).toBe("buscar");
  });

  it("sem o JSON depois de um dia: desiste (ID errado ou partida que o OpenDota não tem)", () => {
    const s = estado({ hasData: false, endedAtMs: null, checkedAt: iso(T0 + 10 * HORA) });
    expect(nextAction(s, T0 + 20 * HORA)).toBe("buscar");
    expect(nextAction(s, T0 + 24 * HORA)).toBeNull();
  });

  it("com o JSON sem análise: pede a análise do replay só 5 minutos depois do fim da partida", () => {
    const s = estado({ endedAtMs: T0 - 4 * MIN, checkedAt: iso(T0 - 2 * MIN), createdAt: iso(T0 - 2 * MIN) });
    expect(nextAction(s, T0)).toBeNull();
    expect(nextAction(s, T0 + 1 * MIN)).toBe("pedir_analise");
  });

  it("replay de partida comum dura semanas na Valve: pede a análise até 6 semanas depois", () => {
    expect(nextAction(estado({ endedAtMs: T0 - 16 * 24 * HORA }), T0 + 2 * MIN)).toBe("pedir_analise");
    expect(nextAction(estado({ endedAtMs: T0 - 41 * 24 * HORA }), T0 + 2 * MIN)).toBe("pedir_analise");
    expect(nextAction(estado({ endedAtMs: T0 - 43 * 24 * HORA }), T0 + 2 * MIN)).toBeNull();
  });

  it("depois do pedido: confere 2, 4 e 8 minutos depois", () => {
    const pedido = estado({ parseRequestedAt: iso(T0), parseRequests: 1, checkedAt: iso(T0) });
    expect(nextAction(pedido, T0 + 1 * MIN)).toBeNull();
    expect(nextAction(pedido, T0 + 2 * MIN)).toBe("buscar");
    const segunda = { ...pedido, checkedAt: iso(T0 + 2 * MIN) };
    expect(nextAction(segunda, T0 + 3 * MIN)).toBeNull();
    expect(nextAction(segunda, T0 + 4 * MIN)).toBe("buscar");
    const terceira = { ...pedido, checkedAt: iso(T0 + 4 * MIN) };
    expect(nextAction(terceira, T0 + 7 * MIN)).toBeNull();
    expect(nextAction(terceira, T0 + 8 * MIN)).toBe("buscar");
  });

  it("uma hora sem a análise: pede de novo, no máximo 3 vezes, e depois mostra o que tem", () => {
    const umaHora = estado({ parseRequestedAt: iso(T0), parseRequests: 1, checkedAt: iso(T0 + 32 * MIN) });
    expect(nextAction(umaHora, T0 + 64 * MIN)).toBe("pedir_analise");
    expect(nextAction({ ...umaHora, parseRequests: 2 }, T0 + 64 * MIN)).toBe("pedir_analise");
    expect(nextAction({ ...umaHora, parseRequests: 3 }, T0 + 64 * MIN)).toBeNull();
    expect(nextAction({ ...umaHora, parseRequests: 3 }, T0 + 30 * 24 * HORA)).toBeNull();
  });
});

describe("a rodada do cron", () => {
  it(`no máximo ${IDAS_POR_RODADA} idas ao OpenDota, da partida mais nova para a mais antiga`, () => {
    const plano = planRound([5, 4, 3, 2, 1], new Map(), T0);
    expect(plano).toEqual([
      { matchId: 5, action: "buscar" },
      { matchId: 4, action: "buscar" },
      { matchId: 3, action: "buscar" },
    ]);
  });

  it("pula a partida pronta e a que ainda está esperando a vez", () => {
    const states = new Map<number, CacheState>([
      [5, estado({ matchId: 5, parsed: true })],
      [4, estado({ matchId: 4, parseRequestedAt: iso(T0), parseRequests: 1, checkedAt: iso(T0) })],
    ]);
    expect(planRound([5, 4, 3, 2, 1], states, T0 + 1 * MIN).map((p) => p.matchId)).toEqual([3, 2, 1]);
  });

  it("rodada sem nada a fazer não vai ao OpenDota", () => {
    const states = new Map<number, CacheState>([[5, estado({ matchId: 5, parsed: true })]]);
    expect(planRound([5], states, T0)).toEqual([]);
  });
});

describe("o que se grava depois de cada ida", () => {
  const agora = iso(T0);

  it("busca com a partida analisada: guarda a resposta inteira e marca pronta", () => {
    const patch = rowPatch(9112644603, undefined, { kind: "partida", data: ANALISADA }, agora);
    expect(patch).toEqual({ dota_match_id: 9112644603, checked_at: agora, data: ANALISADA, parsed: true, fetched_at: agora });
  });

  it("busca com a partida sem análise: guarda e segue esperando", () => {
    const patch = rowPatch(9112676726, undefined, { kind: "partida", data: SEM_ANALISE }, agora);
    expect(patch.parsed).toBe(false);
    expect(patch.data).toBe(SEM_ANALISE);
  });

  it("pedido de análise aceito: conta o pedido e marca a hora", () => {
    expect(rowPatch(9112676726, estado(), { kind: "pedido_aceito" }, agora)).toEqual({
      dota_match_id: 9112676726,
      checked_at: agora,
      parse_requested_at: agora,
      parse_requests: 1,
    });
    expect(rowPatch(9112676726, estado({ parseRequests: 1 }), { kind: "pedido_aceito" }, agora).parse_requests).toBe(2);
  });

  it("OpenDota sem a partida ou fora do ar: só marca a hora da tentativa, sem apagar o que já tinha", () => {
    expect(rowPatch(9112676726, estado(), { kind: "ainda_nao" }, agora)).toEqual({ dota_match_id: 9112676726, checked_at: agora });
    expect(rowPatch(9112676726, undefined, { kind: "falhou", error: "OpenDota respondeu 503" }, agora)).toEqual({
      dota_match_id: 9112676726,
      checked_at: agora,
    });
  });
});
