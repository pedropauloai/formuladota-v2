// Preenche "{chave}" num texto já traduzido que o servidor manda cru (t.raw) para um componente do navegador. Só
// troca nome simples: texto com plural ou escolha fica no servidor, que formata com o next-intl.

export function preencher(modelo: string, valores: Record<string, string | number>): string {
  return modelo.replace(/\{(\w+)\}/g, (inteiro, chave: string) =>
    Object.prototype.hasOwnProperty.call(valores, chave) ? String(valores[chave]) : inteiro
  );
}
