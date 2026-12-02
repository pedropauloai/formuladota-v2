// Qual linha da tabela de chaves liga Minhas partidas. Produção lê sempre a minhas_partidas; só o servidor local de
// desenvolvimento (o do e2e) pode apontar outra linha por MINHAS_PARTIDAS_FLAG_KEY, para o teste não ligar a página de
// verdade (o mesmo precedente da loja de Shards, src/lib/loja/shards/flag-chave.ts).

export const MINHAS_PARTIDAS_FLAG = "minhas_partidas";

export function minhasPartidasFlagKey(env: { NODE_ENV?: string; MINHAS_PARTIDAS_FLAG_KEY?: string }): string {
  if (env.NODE_ENV !== "development") return MINHAS_PARTIDAS_FLAG;
  const key = env.MINHAS_PARTIDAS_FLAG_KEY?.trim() ?? "";
  return /^minhas_partidas_[a-z0-9_]{1,40}$/.test(key) ? key : MINHAS_PARTIDAS_FLAG;
}
