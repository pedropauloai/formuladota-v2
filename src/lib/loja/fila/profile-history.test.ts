import { describe, expect, it } from "vitest";
import { accountForMatch, mergeHistory, partyHistoryRows, type PlayerMatchStats } from "./profile-history";
import type { PartyMatchSummary } from "./party-match";

/** A primeira linha, que o teste exige existir. */
function primeira<T>(linhas: T[]): T {
  const linha = linhas[0];
  if (linha === undefined) throw new Error("sem linha");
  return linha;
}

const TINKER = 34;
const LICH = 31;
const CONTA_DA_LIVE = 1667196039;
const CONTA_DO_PPA = 1123609219;
const CONTA_DO_ALBINO = 101;

const resumo = (over: Partial<PartyMatchSummary> = {}): PartyMatchSummary => ({
  matchId: 9112644603,
  startTime: 1_796_000_000,
  duration: 3000,
  won: true,
  radiant: true,
  radiantScore: 41,
  direScore: 50,
  ppaHeroId: TINKER,
  partyHeroIds: [TINKER, LICH],
  partyAccounts: [CONTA_DA_LIVE, CONTA_DO_ALBINO],
  teammates: [CONTA_DO_ALBINO],
  ...over,
});

const stats = (over: Partial<PlayerMatchStats> = {}): PlayerMatchStats => ({
  matchId: 9112644603,
  heroId: LICH,
  kills: 5,
  deaths: 10,
  assists: 22,
  goldPerMin: 327,
  lastHits: 82,
  denies: 3,
  netWorth: 12900,
  items: [1, 2, 3, 0, 0, 0],
  neutral: 0,
  radiant: true,
  radiantWin: true,
  startTime: 1_796_000_000,
  ...over,
});

describe("accountForMatch", () => {
  it("quem não é o PPA joga com a conta da Steam vinculada", () => {
    expect(accountForMatch({ userId: "albino", ownerId: "ppa", linkedAccount: CONTA_DO_ALBINO, summary: resumo() })).toBe(CONTA_DO_ALBINO);
  });

  it("o PPA usa a conta que jogou o herói dele na partida, mesmo emprestada", () => {
    expect(accountForMatch({ userId: "ppa", ownerId: "ppa", linkedAccount: CONTA_DO_PPA, summary: resumo() })).toBe(CONTA_DA_LIVE);
  });

  it("sem o herói do PPA no resumo, o PPA cai na conta vinculada dele", () => {
    expect(accountForMatch({ userId: "ppa", ownerId: "ppa", linkedAccount: CONTA_DO_PPA, summary: resumo({ ppaHeroId: null }) })).toBe(CONTA_DO_PPA);
    expect(accountForMatch({ userId: "ppa", ownerId: "ppa", linkedAccount: CONTA_DO_PPA, summary: undefined })).toBe(CONTA_DO_PPA);
  });

  it("sem Steam vinculada e sem resumo, não há conta para procurar", () => {
    expect(accountForMatch({ userId: "sem-steam", ownerId: "ppa", linkedAccount: null, summary: undefined })).toBeNull();
  });
});

describe("partyHistoryRows", () => {
  it("com as estatísticas da conta, a vitória sai do lado em que ela jogou", () => {
    const linha = primeira(partyHistoryRows([{ matchId: 9112644603, playedAt: "2026-11-30T22:00:00Z" }], new Map([[9112644603, stats({ radiant: false, radiantWin: true })]]), new Map()));
    expect(linha).toMatchObject({ matchId: 9112644603, won: false, stats: { heroId: LICH, kills: 5 } });
    expect(linha.at.getTime()).toBe(1_796_000_000 * 1000);
  });

  it("sem as estatísticas (jogou com outra conta), a vitória vem do resumo e a linha fica sem herói", () => {
    const linha = primeira(partyHistoryRows([{ matchId: 9112644603, playedAt: "2026-11-30T22:00:00Z" }], new Map(), new Map([[9112644603, resumo({ won: false })]])));
    expect(linha).toMatchObject({ won: false, stats: null });
    expect(linha.at.getTime()).toBe(1_796_000_000 * 1000);
  });

  it("sem resumo e sem estatísticas, o resultado fica em aberto e a data é a do registro", () => {
    const linha = primeira(partyHistoryRows([{ matchId: 1, playedAt: "2026-11-15T20:00:00Z" }], new Map(), new Map()));
    expect(linha).toMatchObject({ matchId: 1, won: null, stats: null });
    expect(linha.at.toISOString()).toBe("2026-11-15T20:00:00.000Z");
  });

  it("partida sem vencedor no OpenDota fica sem resultado, mesmo com as estatísticas", () => {
    const linha = primeira(partyHistoryRows([{ matchId: 1, playedAt: "2026-11-15T20:00:00Z" }], new Map([[1, stats({ matchId: 1, radiantWin: null })]]), new Map()));
    expect(linha.won).toBeNull();
  });
});

describe("mergeHistory", () => {
  it("junta lobby e galera pela data, a mais nova primeiro, e corta no limite", () => {
    const lobby = [
      { kind: "lobby" as const, at: new Date("2026-07-01T20:00:00Z"), id: "l1" },
      { kind: "lobby" as const, at: new Date("2026-11-20T20:00:00Z"), id: "l2" },
    ];
    const galera = [
      { kind: "galera" as const, at: new Date("2026-11-30T20:00:00Z"), id: "g1" },
      { kind: "galera" as const, at: new Date("2026-11-10T20:00:00Z"), id: "g2" },
    ];
    expect(mergeHistory(lobby, galera, 3).map((r) => r.id)).toEqual(["g1", "l2", "g2"]);
  });
});
