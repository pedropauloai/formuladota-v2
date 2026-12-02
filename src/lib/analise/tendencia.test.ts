import { describe, expect, it } from "vitest";
import { tendenciaDe, type PartidaDaTendencia } from "./tendencia";

const p = (over: Partial<PartidaDaTendencia>): PartidaDaTendencia => ({
  id: "1",
  fonte: "ranked",
  heroiId: 34,
  vitoria: true,
  inicio: "2026-12-01T10:00:00Z",
  gpm: 600,
  xpm: 900,
  nota: 0.6,
  posicao: 2,
  ...over,
});

const PARTIDAS: PartidaDaTendencia[] = [
  p({ id: "1", inicio: "2026-11-28T10:00:00Z", vitoria: true, gpm: 500, xpm: 800, nota: 0.5 }),
  p({ id: "2", inicio: "2026-11-29T10:00:00Z", vitoria: false, gpm: 700, xpm: 1000, nota: 0.7 }),
  p({ id: "3", inicio: "2026-11-30T10:00:00Z", heroiId: 39, vitoria: true, gpm: 650, xpm: 950, nota: null, posicao: null }),
  p({ id: "4", inicio: "2026-12-01T10:00:00Z", heroiId: 39, vitoria: false, gpm: null, xpm: null, nota: 0.3, posicao: 1, fonte: "liga" }),
  p({ id: "5", inicio: "2026-12-02T10:00:00Z", heroiId: 26, vitoria: null, gpm: 300, xpm: 500, nota: 0.4, posicao: 5 }),
];

describe("tendenciaDe", () => {
  it("soma vitórias e derrotas sem contar a partida sem resultado, e tira a média só de quem tem o número", () => {
    const t = tendenciaDe(PARTIDAS);
    expect(t).toMatchObject({ partidas: 5, vitorias: 2, derrotas: 2 });
    expect(t.taxa).toBeCloseTo(0.5);
    expect(t.gpm).toBe(Math.round((500 + 700 + 650 + 300) / 4));
    expect(t.xpm).toBe(Math.round((800 + 1000 + 950 + 500) / 4));
    expect(t.nota).toBeCloseTo((0.5 + 0.7 + 0.3 + 0.4) / 4, 6);
  });

  it("por herói: o mais jogado primeiro, com vitória, ouro, experiência e nota de cada um", () => {
    const [tinker, qop, lion] = tendenciaDe(PARTIDAS).porHeroi;
    expect(tinker).toMatchObject({ chave: 34, partidas: 2, vitorias: 1, derrotas: 1, gpm: 600, xpm: 900 });
    expect(tinker?.nota).toBeCloseTo(0.6, 6);
    expect(qop).toMatchObject({ chave: 39, partidas: 2, vitorias: 1, gpm: 650, nota: 0.3 });
    expect(lion).toMatchObject({ chave: 26, partidas: 1, vitorias: 0, derrotas: 0, taxa: null });
  });

  it("por posição: só quem tem posição, na ordem de 1 a 5", () => {
    const linhas = tendenciaDe(PARTIDAS).porPosicao;
    expect(linhas.map((l) => [l.chave, l.partidas])).toEqual([
      [1, 1],
      [2, 2],
      [5, 1],
    ]);
  });

  it("a série das partidas mais recentes, da mais antiga para a mais nova, até o limite", () => {
    const serie = tendenciaDe(PARTIDAS, { serie: 3 }).serie;
    expect(serie.map((s) => s.id)).toEqual(["3", "4", "5"]);
    expect(serie[1]).toMatchObject({ gpm: null, vitoria: false });
  });

  it("sem partida, tudo vazio e sem divisão por zero", () => {
    const t = tendenciaDe([]);
    expect(t).toMatchObject({ partidas: 0, vitorias: 0, taxa: null, gpm: null, xpm: null, nota: null, porHeroi: [], porPosicao: [], serie: [] });
  });

  it("limita a tabela de heróis", () => {
    const muitos = Array.from({ length: 12 }, (_, i) => p({ id: String(i), heroiId: i + 1 }));
    expect(tendenciaDe(muitos, { herois: 8 }).porHeroi).toHaveLength(8);
  });
});
