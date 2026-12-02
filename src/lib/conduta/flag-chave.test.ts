import { describe, expect, it } from "vitest";
import { CONDUTA_FLAG, condutaFlagKey, condutaModoTeste } from "./flag-chave";

describe("qual linha liga a conduta da liga", () => {
  it("produção lê sempre a conduta_liga, mesmo com a variável de teste", () => {
    expect(condutaFlagKey({ NODE_ENV: "production", CONDUTA_FLAG_KEY: "conduta_liga_e2e" })).toBe(CONDUTA_FLAG);
  });

  it("sem NODE_ENV, também a de produção", () => {
    expect(condutaFlagKey({ CONDUTA_FLAG_KEY: "conduta_liga_e2e" })).toBe(CONDUTA_FLAG);
  });

  it("o servidor local de desenvolvimento lê a linha de teste", () => {
    expect(condutaFlagKey({ NODE_ENV: "development", CONDUTA_FLAG_KEY: "conduta_liga_e2e" })).toBe("conduta_liga_e2e");
  });

  it("chave de outra coisa ou malformada cai na de produção", () => {
    expect(condutaFlagKey({ NODE_ENV: "development", CONDUTA_FLAG_KEY: "loja" })).toBe(CONDUTA_FLAG);
    expect(condutaFlagKey({ NODE_ENV: "development", CONDUTA_FLAG_KEY: "conduta_liga_E2E; drop" })).toBe(CONDUTA_FLAG);
    expect(condutaFlagKey({ NODE_ENV: "development" })).toBe(CONDUTA_FLAG);
  });

  it("o modo de teste é o servidor que lê a linha de teste", () => {
    expect(condutaModoTeste({ NODE_ENV: "development", CONDUTA_FLAG_KEY: "conduta_liga_e2e" })).toBe(true);
    expect(condutaModoTeste({ NODE_ENV: "production", CONDUTA_FLAG_KEY: "conduta_liga_e2e" })).toBe(false);
  });
});
