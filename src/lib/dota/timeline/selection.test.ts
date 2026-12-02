import { describe, expect, it } from "vitest";
import { nextSelection } from "./selection";

describe("nextSelection: clicar nas fotos acende os heróis escolhidos, quantos o jogador quiser", () => {
  it("o primeiro clique escolhe o herói", () => {
    expect(nextSelection([], 3)).toEqual([3]);
  });

  it("cada clique em outro herói soma, na ordem dos cliques", () => {
    expect(nextSelection(nextSelection(nextSelection([], 3), 7), 1)).toEqual([3, 7, 1]);
  });

  it("dá para escolher o time inteiro", () => {
    const time = [0, 1, 2, 3, 4].reduce(nextSelection, [] as number[]);
    expect(time).toEqual([0, 1, 2, 3, 4]);
  });

  it("clicar de novo tira o herói e mantém a ordem dos outros", () => {
    expect(nextSelection([3, 7, 1], 7)).toEqual([3, 1]);
  });
});
