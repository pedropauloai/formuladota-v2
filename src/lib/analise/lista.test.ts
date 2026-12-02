import { describe, expect, it } from "vitest";
import { lerLista, listaPath, RANKED_LOBBY_TYPE, vitoriaDe } from "./lista";

// Resposta real de /players/1667196039/matches?lobby_type=7 (conta pública do PPA, 02/12/2026), com os campos pedidos.
const REAL = [
  { match_id: 9112676726, player_slot: 0, radiant_win: false, lobby_type: 7, duration: 3239, game_mode: 22, hero_id: 34, start_time: 1796092021, version: 22, kills: 17, deaths: 12, assists: 10, gold_per_min: 677, xp_per_min: 1108, last_hits: 442, leaver_status: 0 },
  { match_id: 9112644603, player_slot: 128, radiant_win: false, lobby_type: 7, duration: 3052, game_mode: 22, hero_id: 34, start_time: 1796088316, version: null, kills: 18, deaths: 7, assists: 20, gold_per_min: 771, xp_per_min: 1382, last_hits: 467, leaver_status: 0 },
];

describe("listaPath", () => {
  it("pede só ranked, com o limite, a janela de dias e os campos do resumo", () => {
    const url = new URL(`https://x${listaPath(1667196039)}`);
    expect(url.pathname).toBe("/players/1667196039/matches");
    expect(url.searchParams.get("lobby_type")).toBe(String(RANKED_LOBBY_TYPE));
    expect(url.searchParams.get("limit")).toBe("20");
    expect(url.searchParams.get("date")).toBe("60");
    expect(url.searchParams.getAll("project")).toEqual(
      expect.arrayContaining(["hero_id", "start_time", "kills", "deaths", "assists", "gold_per_min", "xp_per_min", "last_hits", "version"])
    );
  });

  it("aceita outro limite (o relatório grátis pede só a última)", () => {
    expect(new URL(`https://x${listaPath(1, { limite: 1 })}`).searchParams.get("limit")).toBe("1");
  });
});

describe("lerLista", () => {
  it("lê a resposta real, da mais nova para a mais antiga, com o resultado de quem jogou", () => {
    const lista = lerLista([REAL[1], REAL[0]]);
    expect(lista.map((p) => p.dotaMatchId)).toEqual([9112676726, 9112644603]);
    expect(lista[0]).toMatchObject({ playerSlot: 0, heroId: 34, vitoria: false, inicio: 1796092021, duracaoS: 3239, abates: 17, mortes: 12, assistencias: 10, gpm: 677, xpm: 1108, lastHits: 442, analisada: true });
    // Dire (slot 128) com vitória dos Temidos: venceu.
    expect(lista[1]).toMatchObject({ playerSlot: 128, vitoria: true, analisada: false });
  });

  it("descarta o que não é ranked, o que veio torto e o repetido", () => {
    const lista = lerLista([
      REAL[0],
      { ...REAL[0] },
      { ...REAL[1], lobby_type: 0 },
      { ...REAL[1], match_id: "9112644603" },
      { ...REAL[1], match_id: 9100000001, duration: 0 },
      null,
      "x",
    ]);
    expect(lista.map((p) => p.dotaMatchId)).toEqual([9112676726]);
  });

  it("resposta que não é lista vira lista vazia (perfil privado devolve [])", () => {
    expect(lerLista({ error: "x" })).toEqual([]);
    expect(lerLista([])).toEqual([]);
  });
});

describe("vitoriaDe", () => {
  it("Iluminados vencem com radiant_win, Temidos sem ele; sem resultado fica null", () => {
    expect(vitoriaDe(0, true)).toBe(true);
    expect(vitoriaDe(4, false)).toBe(false);
    expect(vitoriaDe(128, false)).toBe(true);
    expect(vitoriaDe(132, true)).toBe(false);
    expect(vitoriaDe(0, null)).toBeNull();
  });
});
