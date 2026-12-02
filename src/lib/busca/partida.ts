// O ID da partida da Valve colado na busca: o número sozinho ou o endereço do OpenDota, do STRATZ, do Dotabuff ou do
// próprio placar. Lógica pura.

// De 7 a 12 dígitos: as partidas de hoje passam de 8 bilhões; abaixo disso o número é mais provável ser um nick.
const SO_O_NUMERO = /^\d{7,12}$/;
const NO_ENDERECO = /\/(?:matches|partida(?:\/historico)?)\/(\d{7,12})(?=$|[/?#])/i;

export function idDaPartida(texto: string): string | null {
  const t = texto.trim();
  if (SO_O_NUMERO.test(t)) return t;
  return NO_ENDERECO.exec(t)?.[1] ?? null;
}
