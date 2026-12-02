import { describe, expect, it } from "vitest";
import { lerLinha, lerLinhas, mesclarLinhas, substituirPelaLeitura, tirarLinha, type LinhaGlobal } from "./linha";

const AUTOR = "5b0a6a1e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";
const linha = (id: number, texto = `m${id}`): LinhaGlobal => ({ id, autorId: AUTOR, nick: "PPA", foto: null, texto, em: `2026-12-02T22:00:${String(id % 60).padStart(2, "0")}Z` });

describe("a linha pública que chega pelo Broadcast", () => {
  it("lê a linha do banco", () => {
    expect(lerLinha({ id: 7, autorId: AUTOR, nick: "PPA", foto: "https://x/a.jpg", texto: "oi", em: "2026-12-02T22:00:00.123+00:00" })).toEqual({
      id: 7, autorId: AUTOR, nick: "PPA", foto: "https://x/a.jpg", texto: "oi", em: "2026-12-02T22:00:00.123+00:00",
    });
  });

  it("joga fora o que não é do público", () => {
    const lida = lerLinha({ ...linha(1), chave: "m1", email: "x@y.z", is_test: true });
    expect(Object.keys(lida ?? {}).sort()).toEqual(["autorId", "em", "foto", "id", "nick", "texto"]);
  });

  it("recusa o que não tem cara de linha", () => {
    expect(lerLinha(null)).toBeNull();
    expect(lerLinha({ id: "1", texto: "oi" })).toBeNull();
    expect(lerLinha({ ...linha(1), autorId: "não é uuid" })).toBeNull();
    expect(lerLinha({ ...linha(1), texto: "x".repeat(301) })).toBeNull();
  });

  it("de uma lista, fica só o que é linha", () => {
    expect(lerLinhas([linha(1), { id: "x" }, linha(2)]).map((l) => l.id)).toEqual([1, 2]);
    expect(lerLinhas("nada")).toEqual([]);
  });
});

describe("a lista na tela", () => {
  it("junta sem repetir, na ordem de chegada ao banco", () => {
    expect(mesclarLinhas([linha(1), linha(3)], [linha(2), linha(3, "outra")]).map((l) => l.id)).toEqual([1, 2, 3]);
  });

  it("guarda só as últimas", () => {
    const muitas = Array.from({ length: 10 }, (_, i) => linha(i + 1));
    expect(mesclarLinhas([], muitas, 4).map((l) => l.id)).toEqual([7, 8, 9, 10]);
  });

  it("a apagada sai", () => {
    expect(tirarLinha([linha(1), linha(2)], 1).map((l) => l.id)).toEqual([2]);
  });

  it("a leitura nova manda no que cobre e mantém o que chegou depois", () => {
    // A 2 foi apagada com a conexão fora; a 9 chegou pelo Broadcast enquanto a leitura voltava.
    const atual = [linha(1), linha(2), linha(3), linha(9)];
    expect(substituirPelaLeitura(atual, [linha(1), linha(3), linha(5)]).map((l) => l.id)).toEqual([1, 3, 5, 9]);
    expect(substituirPelaLeitura(atual, []).map((l) => l.id)).toEqual([1, 2, 3, 9]);
  });
});
