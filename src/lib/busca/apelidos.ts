// Os apelidos que o doteiro digita na busca: a lista oficial da Valve (NameAliases dos arquivos do jogo, guardada em
// src/data/dota-hero-aliases.json e refeita a cada patch por `pnpm gen:apelidos`) e, à parte, os brasileiros que
// faltam nela. Lógica pura.

/** O valor de NameAliases ("am;wei", "Rizzrack; Shredder; Timbersaw"): o jogo separa por ponto e vírgula ou vírgula. */
export function lerApelidosDoJogo(valor: string | undefined): string[] {
  const vistos = new Set<string>();
  const apelidos: string[] = [];
  for (const parte of (valor ?? "").split(/[;,]/)) {
    const apelido = parte.trim();
    if (!apelido || vistos.has(apelido.toLowerCase())) continue;
    vistos.add(apelido.toLowerCase());
    apelidos.push(apelido);
  }
  return apelidos;
}

// Só o que a Valve não tem e nenhum pedaço do nome acha (o teste confere): a lista fica curta de propósito.
export const APELIDOS_BR: Readonly<Record<number, readonly string[]>> = {
  1: ["magina"], // Anti-Mage: o nome dele no DotA 1
  42: ["leoric"], // Wraith King: o Skeleton King do DotA 1
  61: ["aranha"], // Broodmother
  78: ["panda"], // Brewmaster
};
