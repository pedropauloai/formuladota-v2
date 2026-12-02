// Qual linha da tabela de flags liga a conduta da liga. Produção lê sempre a conduta_liga; só o servidor local de
// desenvolvimento (o do e2e) pode apontar outra linha por CONDUTA_FLAG_KEY, para o teste não ligar nada de verdade
// (o mesmo desenho da loja de Shards e da sala de voz).

export const CONDUTA_FLAG = "conduta_liga";

type Ambiente = { NODE_ENV?: string; CONDUTA_FLAG_KEY?: string };

export function condutaFlagKey(env: Ambiente): string {
  if (env.NODE_ENV !== "development") return CONDUTA_FLAG;
  const key = env.CONDUTA_FLAG_KEY?.trim() ?? "";
  return /^conduta_liga_[a-z0-9_]{1,40}$/.test(key) ? key : CONDUTA_FLAG;
}

/** No modo de teste o site só enxerga partidas e avisos de teste; em produção, só os reais. */
export function condutaModoTeste(env: Ambiente): boolean {
  return condutaFlagKey(env) !== CONDUTA_FLAG;
}
