import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { partidaDaLiga, type LinhaDaLiga } from "./liga";
import { montarRelatorio } from "./relatorio/montar";
import { indiceDoSlot, resumoDaPartida } from "./resumo";

type Raw = Record<string, unknown>;
// A partida analisada como se fosse de um lobby do site: o objeto de cada jogador em match_players.raw_opendota e as
// lutas, os objetivos e o draft em match_details.
const M2 = JSON.parse(readFileSync(new URL("../dota/__fixtures__/opendota-9112644603-analisada.json", import.meta.url), "utf8")) as Raw;
const jogadores = M2.players as Raw[];
const linhas: LinhaDaLiga[] = jogadores.map((p, i) => ({ user_id: i === 5 ? "u-ppa" : null, player_slot: Number(p.player_slot), raw_opendota: p }));
const detalhes = { teamfights: M2.teamfights, objectives: M2.objectives, picks_bans: M2.picks_bans };

describe("partidaDaLiga", () => {
  it("monta a partida no formato da OpenDota com o resultado, a duração e o início dos jogadores", () => {
    const m = partidaDaLiga(9112644603, linhas, detalhes);
    expect(m).toMatchObject({ match_id: 9112644603, duration: 3052, radiant_win: false, start_time: 1796088316 });
    expect((m?.players as unknown[]).length).toBe(10);
  });

  it("o resumo e o relatório saem iguais aos da resposta inteira da OpenDota", () => {
    const m = partidaDaLiga(9112644603, linhas, detalhes)!;
    const i = indiceDoSlot(m, 128)!;
    expect(resumoDaPartida(m, i, { accountId: null })).toMatchObject({ heroId: 34, vitoria: true, posicao: 1, analisada: true });
    const liga = montarRelatorio(m, i, { fonte: "liga" }, { metaItens: null, medianas: null });
    const ranked = montarRelatorio(M2, 5, { fonte: "liga" }, { metaItens: null, medianas: null });
    expect(liga.constatacoes).toEqual(ranked.constatacoes);
  });

  it("partida com jogador ainda sem o objeto da OpenDota não monta", () => {
    expect(partidaDaLiga(1, [...linhas.slice(0, 9), { user_id: null, player_slot: 132, raw_opendota: null }], detalhes)).toBeNull();
  });
});
