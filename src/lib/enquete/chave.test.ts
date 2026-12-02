import { describe, expect, it } from "vitest";
import { ENQUETE_LIGA, ENQUETE_LIGA_ANTIGA, enqueteLigaChave } from "./chave";

describe("enqueteLigaChave", () => {
  it("produção lê sempre a enquete da liga, mesmo com a variável do teste", () => {
    expect(enqueteLigaChave({ NODE_ENV: "production", ENQUETE_CHAVE: "liga_gratis_24h_e2e" })).toBe(ENQUETE_LIGA);
  });

  it("sem NODE_ENV (como no Worker) também lê a enquete da liga", () => {
    expect(enqueteLigaChave({ ENQUETE_CHAVE: "liga_gratis_24h_e2e" })).toBe(ENQUETE_LIGA);
  });

  it("o servidor local sem a variável lê a enquete da liga", () => {
    expect(enqueteLigaChave({ NODE_ENV: "development" })).toBe(ENQUETE_LIGA);
  });

  it("o servidor local do e2e lê a enquete de teste", () => {
    expect(enqueteLigaChave({ NODE_ENV: "development", ENQUETE_CHAVE: "liga_gratis_24h_e2e" })).toBe("liga_gratis_24h_e2e");
  });

  it("a variável não aponta a enquete antiga nem nome fora do padrão", () => {
    expect(enqueteLigaChave({ NODE_ENV: "development", ENQUETE_CHAVE: ENQUETE_LIGA_ANTIGA })).toBe(ENQUETE_LIGA);
    expect(enqueteLigaChave({ NODE_ENV: "development", ENQUETE_CHAVE: "liga_gratis_24h" })).toBe(ENQUETE_LIGA);
    expect(enqueteLigaChave({ NODE_ENV: "development", ENQUETE_CHAVE: "liga_gratis_24h_E2E; drop" })).toBe(ENQUETE_LIGA);
  });

  it("as chaves passam no check de poll_key da migration 180", () => {
    for (const chave of [ENQUETE_LIGA, ENQUETE_LIGA_ANTIGA, "liga_gratis_24h_e2e"]) expect(chave).toMatch(/^[a-z0-9_]{1,60}$/);
  });
});
