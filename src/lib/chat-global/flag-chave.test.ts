import { describe, expect, it } from "vitest";
import { CHAT_GLOBAL_FLAG, chatGlobalFlagKey, chatGlobalModoTeste, topicoDoChat } from "./flag-chave";

describe("qual linha liga o chat global", () => {
  it("produção lê sempre a chat_global, mesmo com a variável de teste", () => {
    expect(chatGlobalFlagKey({ NODE_ENV: "production", CHAT_GLOBAL_FLAG_KEY: "chat_global_e2e" })).toBe(CHAT_GLOBAL_FLAG);
    expect(chatGlobalModoTeste({ NODE_ENV: "production", CHAT_GLOBAL_FLAG_KEY: "chat_global_e2e" })).toBe(false);
  });

  it("o servidor local do e2e lê a linha de teste", () => {
    expect(chatGlobalFlagKey({ NODE_ENV: "development", CHAT_GLOBAL_FLAG_KEY: "chat_global_e2e" })).toBe("chat_global_e2e");
    expect(chatGlobalModoTeste({ NODE_ENV: "development", CHAT_GLOBAL_FLAG_KEY: "chat_global_e2e" })).toBe(true);
  });

  it("valor fora do formato cai na chave de produção", () => {
    expect(chatGlobalFlagKey({ NODE_ENV: "development", CHAT_GLOBAL_FLAG_KEY: "loja" })).toBe(CHAT_GLOBAL_FLAG);
    expect(chatGlobalFlagKey({ NODE_ENV: "development" })).toBe(CHAT_GLOBAL_FLAG);
  });

  it("cada ambiente tem o seu tópico do Broadcast", () => {
    expect(topicoDoChat(false)).toBe("chat-global");
    expect(topicoDoChat(true)).toBe("chat-global-teste");
  });
});
