// Qual enquete o site lê e grava. Produção usa sempre a liga_gratis_24h; só o servidor local de desenvolvimento
// (o do e2e) pode apontar uma enquete de teste por ENQUETE_CHAVE, para o teste não mexer no número nem na lista
// de verdade (o mesmo desenho da chave de teste dos Shards, src/lib/loja/shards/flag-chave.ts).

/**
 * A enquete da liga que vale hoje. Chave nova em 02/12/2026: a pergunta passou a dizer a liga que vai voltar
 * (grátis, 24 horas, com punição) e a contagem recomeçou. Os votos da pergunta antiga ficam em "liga_formuladota".
 */
export const ENQUETE_LIGA = "liga_gratis_24h";

/** A pergunta antiga (19/11/2026), guardada com os votos dela: o admin ainda vê quem votou. */
export const ENQUETE_LIGA_ANTIGA = "liga_formuladota";

export function enqueteLigaChave(env: { NODE_ENV?: string; ENQUETE_CHAVE?: string }): string {
  if (env.NODE_ENV !== "development") return ENQUETE_LIGA;
  const chave = env.ENQUETE_CHAVE?.trim() ?? "";
  return /^liga_gratis_24h_[a-z0-9_]{1,30}$/.test(chave) ? chave : ENQUETE_LIGA;
}
