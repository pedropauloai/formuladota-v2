// Qual linha da tabela de flags liga o chat global. Produção lê sempre a chat_global; só o servidor local de
// desenvolvimento (o do e2e) pode apontar outra linha por CHAT_GLOBAL_FLAG_KEY, para o teste não ligar nada de verdade
// (o mesmo desenho da conduta, da loja de Shards e da sala de voz). No modo de teste, o chat só lê e escreve mensagens
// de teste, num tópico do Broadcast só delas.

export const CHAT_GLOBAL_FLAG = "chat_global";

type Ambiente = { NODE_ENV?: string; CHAT_GLOBAL_FLAG_KEY?: string };

export function chatGlobalFlagKey(env: Ambiente): string {
  if (env.NODE_ENV !== "development") return CHAT_GLOBAL_FLAG;
  const key = env.CHAT_GLOBAL_FLAG_KEY?.trim() ?? "";
  return /^chat_global_[a-z0-9_]{1,40}$/.test(key) ? key : CHAT_GLOBAL_FLAG;
}

export function chatGlobalModoTeste(env: Ambiente): boolean {
  return chatGlobalFlagKey(env) !== CHAT_GLOBAL_FLAG;
}

/** O tópico do Broadcast de cada ambiente; o mesmo nome que o banco usa (_chat_global_topico). */
export function topicoDoChat(teste: boolean): string {
  return teste ? "chat-global-teste" : "chat-global";
}
