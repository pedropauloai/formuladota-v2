import { describe, expect, it } from "vitest";
import { MINHAS_PARTIDAS_FLAG, minhasPartidasFlagKey } from "./flag-chave";

describe("minhasPartidasFlagKey", () => {
  it("produção lê sempre a minhas_partidas, mesmo com a variável do teste", () => {
    expect(minhasPartidasFlagKey({ NODE_ENV: "production", MINHAS_PARTIDAS_FLAG_KEY: "minhas_partidas_e2e" })).toBe(MINHAS_PARTIDAS_FLAG);
  });

  it("sem NODE_ENV (como no Worker) também lê a minhas_partidas", () => {
    expect(minhasPartidasFlagKey({ MINHAS_PARTIDAS_FLAG_KEY: "minhas_partidas_e2e" })).toBe(MINHAS_PARTIDAS_FLAG);
  });

  it("o servidor local sem a variável lê a minhas_partidas", () => {
    expect(minhasPartidasFlagKey({ NODE_ENV: "development" })).toBe(MINHAS_PARTIDAS_FLAG);
  });

  it("o servidor local do e2e lê a linha do teste", () => {
    expect(minhasPartidasFlagKey({ NODE_ENV: "development", MINHAS_PARTIDAS_FLAG_KEY: "minhas_partidas_e2e" })).toBe("minhas_partidas_e2e");
  });

  it("a variável não aponta outra chave do site nem nome fora do padrão", () => {
    expect(minhasPartidasFlagKey({ NODE_ENV: "development", MINHAS_PARTIDAS_FLAG_KEY: "loja" })).toBe(MINHAS_PARTIDAS_FLAG);
    expect(minhasPartidasFlagKey({ NODE_ENV: "development", MINHAS_PARTIDAS_FLAG_KEY: "loja_shards_e2e" })).toBe(MINHAS_PARTIDAS_FLAG);
    expect(minhasPartidasFlagKey({ NODE_ENV: "development", MINHAS_PARTIDAS_FLAG_KEY: "minhas_partidas_E2E; drop" })).toBe(MINHAS_PARTIDAS_FLAG);
  });
});
