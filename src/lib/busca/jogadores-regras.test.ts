import { describe, expect, it } from "vitest";
import { escaparLike, limparNick, ordenarPorNick } from "./jogadores-regras";

describe("o texto que vale buscar como nick", () => {
  it("tira espaço das pontas e junta os do meio", () => {
    expect(limparNick("  only   mid ")).toBe("only mid");
  });

  it("menos de 2 letras ou mais de 32 não busca", () => {
    expect(limparNick("a")).toBeNull();
    expect(limparNick("   ")).toBeNull();
    expect(limparNick("x".repeat(33))).toBeNull();
    expect(limparNick("x".repeat(32))).toBe("x".repeat(32));
  });

  it("tira caractere invisível", () => {
    expect(limparNick("pp​a")).toBe("ppa");
  });
});

describe("curinga do ILIKE vira letra", () => {
  it("porcentagem, sublinhado e barra invertida são escapados", () => {
    expect(escaparLike("100%_a\\b")).toBe("100\\%\\_a\\\\b");
    expect(escaparLike("ppa")).toBe("ppa");
  });
});

describe("ordem dos jogadores achados", () => {
  it("nick igual, depois começo do nick, começo de palavra e pedaço; empate pelo mais curto", () => {
    const achados = [{ nome: "xppay" }, { nome: "Joao PPA" }, { nome: "PPAzinho" }, { nome: "ppa" }, { nome: "PPAzao" }];
    expect(ordenarPorNick("ppa", achados).map((a) => a.nome)).toEqual(["ppa", "PPAzao", "PPAzinho", "Joao PPA", "xppay"]);
  });

  it("acento e maiúscula não mudam a ordem", () => {
    expect(ordenarPorNick("joao", [{ nome: "Zé João" }, { nome: "João" }]).map((a) => a.nome)).toEqual(["João", "Zé João"]);
  });

  it("quem não tem o que se digitou no nick fica de fora (o endereço antigo do perfil achou, mas o nick é outro)", () => {
    expect(ordenarPorNick("am", [{ nome: "YaGod" }, { nome: "ING_AM" }, { nome: "p1nky" }]).map((a) => a.nome)).toEqual(["ING_AM"]);
    expect(ordenarPorNick("чест", [{ nome: "честность" }]).map((a) => a.nome)).toEqual(["честность"]);
  });
});
