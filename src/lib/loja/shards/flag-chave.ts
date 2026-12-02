// Qual linha da tabela de flags liga a loja de Shards. Produção lê sempre a loja_shards; só o servidor local de
// desenvolvimento (o do e2e) pode apontar outra linha por SHARDS_FLAG_KEY, para o teste não ligar a venda de
// verdade (o mesmo precedente da sala de voz, src/lib/sala/flag-chave.ts).

export const SHARDS_FLAG = "loja_shards";

export function shardsFlagKey(env: { NODE_ENV?: string; SHARDS_FLAG_KEY?: string }): string {
  if (env.NODE_ENV !== "development") return SHARDS_FLAG;
  const key = env.SHARDS_FLAG_KEY?.trim() ?? "";
  return /^loja_shards_[a-z0-9_]{1,40}$/.test(key) ? key : SHARDS_FLAG;
}
