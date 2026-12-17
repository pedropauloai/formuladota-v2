import type { Pacote } from "@/lib/loja/shards/pacotes";

type Sugestao = { tipo: "vazio" | "invalido" | "acima" } | { tipo: "pacote"; pacote: Pacote };

/** Compara opções inteiras do catálogo. O texto digitado nunca é valor de pedido. */
export function sugerirPacote(texto: string, pacotes: readonly Pacote[]): Sugestao {
  const valor = texto.trim();
  if (!valor) return { tipo: "vazio" };
  if (!/^\d+$/.test(valor)) return { tipo: "invalido" };
  const quantidade = Number(valor);
  if (!Number.isSafeInteger(quantidade) || quantidade < 1) return { tipo: "invalido" };
  const pacote = pacotes.reduce<Pacote | null>((melhor, p) => {
    if (p.shards < quantidade) return melhor;
    if (!melhor || p.precoCents < melhor.precoCents) return p;
    if (p.precoCents === melhor.precoCents && p.shards > melhor.shards) return p;
    return melhor;
  }, null);
  return pacote ? { tipo: "pacote", pacote } : { tipo: "acima" };
}
