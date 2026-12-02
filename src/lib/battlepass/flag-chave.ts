// Qual linha da tabela de flags liga a venda do Battlepass. Produção lê sempre a battlepass_venda; só o servidor
// local de desenvolvimento (o do e2e) pode apontar outra linha por BATTLEPASS_FLAG_KEY, para o teste não ligar a
// venda de verdade (o mesmo precedente da loja de Shards, src/lib/loja/shards/flag-chave.ts).

export const BATTLEPASS_FLAG = "battlepass_venda";

export function battlepassFlagKey(env: { NODE_ENV?: string; BATTLEPASS_FLAG_KEY?: string }): string {
  if (env.NODE_ENV !== "development") return BATTLEPASS_FLAG;
  const key = env.BATTLEPASS_FLAG_KEY?.trim() ?? "";
  return /^battlepass_venda_[a-z0-9_]{1,40}$/.test(key) ? key : BATTLEPASS_FLAG;
}
