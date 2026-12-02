import { describe, expect, it } from "vitest";
import { friendsStartOpen } from "./friends-start";

describe("friendsStartOpen", () => {
  it("começa fechada onde a faixa da esquerda é da página: os canais da /sala e a tabela do /meta", () => {
    expect(friendsStartOpen("/sala", true)).toBe(false);
    expect(friendsStartOpen("/meta", true)).toBe(false);
  });

  it("nas outras páginas segue a preferência da pessoa", () => {
    expect(friendsStartOpen("/fila", true)).toBe(true);
    expect(friendsStartOpen("/fila", false)).toBe(false);
    expect(friendsStartOpen(undefined, true)).toBe(true);
  });
});
