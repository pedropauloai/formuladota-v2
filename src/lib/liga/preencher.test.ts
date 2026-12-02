import { describe, expect, it } from "vitest";
import { preencher } from "./preencher";

describe("preencher", () => {
  it("troca cada chave pelo valor", () => {
    expect(preencher("Diferença de {n} de MMR", { n: "8" })).toBe("Diferença de 8 de MMR");
    expect(preencher("{a} contra {b}", { a: "50,2%", b: 49.8 })).toBe("50,2% contra 49.8");
  });

  it("deixa a chave que não veio, sem quebrar o texto", () => {
    expect(preencher("{ordem} mais forte", {})).toBe("{ordem} mais forte");
  });

  it("não lê chave herdada do objeto", () => {
    expect(preencher("{toString}", {})).toBe("{toString}");
  });
});
