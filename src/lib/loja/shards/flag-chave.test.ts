import { describe, expect, it } from "vitest";
import { SHARDS_FLAG, shardsFlagKey } from "./flag-chave";

describe("shardsFlagKey", () => {
  it("produção lê sempre a loja_shards, mesmo com a variável do teste", () => {
    expect(shardsFlagKey({ NODE_ENV: "production", SHARDS_FLAG_KEY: "loja_shards_e2e" })).toBe(SHARDS_FLAG);
  });

  it("sem NODE_ENV (como no Worker) também lê a loja_shards", () => {
    expect(shardsFlagKey({ SHARDS_FLAG_KEY: "loja_shards_e2e" })).toBe(SHARDS_FLAG);
  });

  it("o servidor local sem a variável lê a loja_shards", () => {
    expect(shardsFlagKey({ NODE_ENV: "development" })).toBe(SHARDS_FLAG);
  });

  it("o servidor local do e2e lê a linha do teste", () => {
    expect(shardsFlagKey({ NODE_ENV: "development", SHARDS_FLAG_KEY: "loja_shards_e2e" })).toBe("loja_shards_e2e");
  });

  it("a variável não aponta outra flag do site nem nome fora do padrão", () => {
    expect(shardsFlagKey({ NODE_ENV: "development", SHARDS_FLAG_KEY: "loja" })).toBe(SHARDS_FLAG);
    expect(shardsFlagKey({ NODE_ENV: "development", SHARDS_FLAG_KEY: "sala_voz_e2e" })).toBe(SHARDS_FLAG);
    expect(shardsFlagKey({ NODE_ENV: "development", SHARDS_FLAG_KEY: "loja_shards_E2E; drop" })).toBe(SHARDS_FLAG);
  });
});
