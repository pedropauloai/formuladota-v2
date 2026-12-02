import { describe, expect, it } from "vitest";
import { BATTLEPASS_FLAG, battlepassFlagKey } from "./flag-chave";

describe("battlepassFlagKey", () => {
  it("produção lê sempre a battlepass_venda, mesmo com a variável do teste", () => {
    expect(battlepassFlagKey({ NODE_ENV: "production", BATTLEPASS_FLAG_KEY: "battlepass_venda_e2e" })).toBe(BATTLEPASS_FLAG);
    expect(battlepassFlagKey({ BATTLEPASS_FLAG_KEY: "battlepass_venda_e2e" })).toBe(BATTLEPASS_FLAG);
  });

  it("o servidor local do e2e lê a linha do teste", () => {
    expect(battlepassFlagKey({ NODE_ENV: "development", BATTLEPASS_FLAG_KEY: "battlepass_venda_e2e" })).toBe("battlepass_venda_e2e");
    expect(battlepassFlagKey({ NODE_ENV: "development" })).toBe(BATTLEPASS_FLAG);
  });

  it("a variável não aponta outra flag do site nem nome fora do padrão", () => {
    expect(battlepassFlagKey({ NODE_ENV: "development", BATTLEPASS_FLAG_KEY: "loja_shards_e2e" })).toBe(BATTLEPASS_FLAG);
    expect(battlepassFlagKey({ NODE_ENV: "development", BATTLEPASS_FLAG_KEY: "battlepass_venda" })).toBe(BATTLEPASS_FLAG);
    expect(battlepassFlagKey({ NODE_ENV: "development", BATTLEPASS_FLAG_KEY: "battlepass_venda_E2E; drop" })).toBe(BATTLEPASS_FLAG);
  });
});
