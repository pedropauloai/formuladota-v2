// Lista de palavras do chat (spec, "Evidência automática"): acha o termo inteiro ignorando maiúscula, acento,
// letra repetida e número no lugar de letra. Só gera evidência para o PPA; nunca pune sozinha.

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

export interface ListaDePalavras {
  termos: { termo: string; padrao: RegExp }[];
}

/** Minúsculas, sem acento, número trocado por letra, e tudo que não é letra ou número vira um espaço só. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[013457@$]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Cada letra do termo aceita repetição ("lixoooo"); o termo precisa começar e terminar numa fronteira de palavra. */
export function compilarLista(termos: string[]): ListaDePalavras {
  const vistos = new Set<string>();
  const lista: ListaDePalavras["termos"] = [];
  for (const bruto of termos) {
    const termo = normalizarTexto(bruto);
    if (!termo || vistos.has(termo)) continue;
    vistos.add(termo);
    const corpo = termo
      .split(" ")
      .map((parte) => [...parte].map((c) => `${c}+`).join(""))
      .join(" +");
    lista.push({ termo, padrao: new RegExp(`(?:^| )${corpo}(?= |$)`) });
  }
  return { termos: lista };
}

/** Os termos da lista que aparecem no texto, cada um uma vez, na ordem da lista. */
export function acharPalavras(texto: string, lista: ListaDePalavras): string[] {
  const normalizado = normalizarTexto(texto);
  if (!normalizado) return [];
  return lista.termos.filter((t) => t.padrao.test(normalizado)).map((t) => t.termo);
}
