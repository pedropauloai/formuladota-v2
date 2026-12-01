import { describe, expect, it } from "vitest";
import { partySlots, type SlotPlayer, type SlotSummary } from "./party-slots";

// A partida das 22:25 de 30/11: o PPA de Tinker numa conta emprestada, Albino Moreno de Lich, Titico de
// Slardar, Nasky de Sniper e Nunca desis de Winter Wyvern.
const TINKER = 34;
const LICH = 31;
const SLARDAR = 28;
const SNIPER = 35;
const WINTER_WYVERN = 112;
const CONTA_DA_LIVE = 1667196039;
const CONTA_DO_PPA = 1123609219;

const jogador = (userId: string, account: number | null, owner = false): SlotPlayer => ({ userId, owner, account });
const PPA = jogador("ppa", CONTA_DO_PPA, true);
const ALBINO = jogador("albino", 101);
const TITICO = jogador("titico", 102);
const NASKY = jogador("nasky", 103);
const NUNCA = jogador("nunca", 104);

const resumo = (over: Partial<SlotSummary> = {}): SlotSummary => ({
  ppaHeroId: TINKER,
  partyHeroIds: [TINKER, LICH, SLARDAR, SNIPER, WINTER_WYVERN],
  partyAccounts: [CONTA_DA_LIVE, 101, 102, 103, 104],
  ...over,
});

// Cada vaga como [herói, quem jogou]: o que a tela mostra, sem o resto do jogador.
const vagas = (summary: SlotSummary | undefined, players: SlotPlayer[]) => partySlots(summary, players).map((s) => [s.heroId, s.player.userId]);

describe("partySlots", () => {
  it("casa cada herói com quem jogou pela conta, e o PPA abre a lista mesmo numa conta emprestada", () => {
    expect(vagas(resumo(), [PPA, NUNCA, TITICO, NASKY, ALBINO])).toEqual([
      [TINKER, "ppa"],
      [LICH, "albino"],
      [SLARDAR, "titico"],
      [SNIPER, "nasky"],
      [WINTER_WYVERN, "nunca"],
    ]);
  });

  it("o PPA na conta dele aparece uma vez só", () => {
    expect(vagas(resumo({ partyAccounts: [CONTA_DO_PPA, 101, 102, 103, 104] }), [PPA, ALBINO, TITICO, NASKY, NUNCA])).toEqual([
      [TINKER, "ppa"],
      [LICH, "albino"],
      [SLARDAR, "titico"],
      [SNIPER, "nasky"],
      [WINTER_WYVERN, "nunca"],
    ]);
  });

  it("o herói de quem não tem conta no site fica fora da lista: anônimo ou Steam sem vínculo", () => {
    expect(vagas(resumo({ partyAccounts: [CONTA_DA_LIVE, 101, null, 999, 104] }), [PPA, ALBINO, NUNCA])).toEqual([
      [TINKER, "ppa"],
      [LICH, "albino"],
      [WINTER_WYVERN, "nunca"],
    ]);
  });

  it("quem vincula a Steam depois passa a aparecer, com o herói que jogou", () => {
    const resumoDaPartida = resumo({ partyAccounts: [CONTA_DA_LIVE, 101, 102, 103, 104] });
    expect(vagas(resumoDaPartida, [PPA, ALBINO, NUNCA]).map(([heroi]) => heroi)).toEqual([TINKER, LICH, WINTER_WYVERN]);
    expect(vagas(resumoDaPartida, [PPA, ALBINO, NUNCA, TITICO])).toEqual([
      [TINKER, "ppa"],
      [LICH, "albino"],
      [SLARDAR, "titico"],
      [WINTER_WYVERN, "nunca"],
    ]);
  });

  it("quem jogou com outra conta da Steam (ou sem Steam vinculada) vai para o fim, sem herói, na ordem da lista", () => {
    const semSteam = jogador("sem-steam", null);
    expect(vagas(resumo({ partyAccounts: [CONTA_DA_LIVE, 101, 555, 103, 104] }), [PPA, TITICO, ALBINO, semSteam, NASKY, NUNCA])).toEqual([
      [TINKER, "ppa"],
      [LICH, "albino"],
      [SNIPER, "nasky"],
      [WINTER_WYVERN, "nunca"],
      [null, "titico"],
      [null, "sem-steam"],
    ]);
  });

  it("resumo antigo, sem as contas: só o PPA casa, pelo herói dele, e a galera vai para o fim", () => {
    expect(vagas(resumo({ partyAccounts: null }), [PPA, ALBINO, TITICO])).toEqual([
      [TINKER, "ppa"],
      [null, "albino"],
      [null, "titico"],
    ]);
  });

  it("resumo antigo, sem os heróis: todo mundo numa vaga sem herói", () => {
    expect(vagas(resumo({ partyHeroIds: null, partyAccounts: null }), [PPA, ALBINO])).toEqual([
      [null, "ppa"],
      [null, "albino"],
    ]);
  });

  it("partida sem resumo: todo mundo numa vaga sem herói, na ordem da lista", () => {
    expect(vagas(undefined, [PPA, ALBINO, TITICO])).toEqual([
      [null, "ppa"],
      [null, "albino"],
      [null, "titico"],
    ]);
  });

  it("sem nenhuma conta do PPA na partida, a primeira vaga também casa pela conta, e ele vai para o fim", () => {
    const semPpa = resumo({ ppaHeroId: null, partyHeroIds: [LICH, SLARDAR], partyAccounts: [101, 102] });
    expect(vagas(semPpa, [PPA, ALBINO, TITICO])).toEqual([
      [LICH, "albino"],
      [SLARDAR, "titico"],
      [null, "ppa"],
    ]);
  });

  it("o herói do PPA fora da lista (o OpenDota mandou 0) não dá a ele a vaga de outro", () => {
    const heroiZero = resumo({ ppaHeroId: 0, partyHeroIds: [LICH, SLARDAR], partyAccounts: [101, 102] });
    expect(vagas(heroiZero, [PPA, ALBINO, TITICO])).toEqual([
      [LICH, "albino"],
      [SLARDAR, "titico"],
      [null, "ppa"],
    ]);
  });
});
