// Destino de volta (?next=) seguro: só caminho interno do site, nunca outro domínio. Usado na volta
// da vinculação da Steam (a fila da party manda a pessoa vincular e quer ela de volta na fila).

const INTERNAL_PATH = /^\/(?![/\\])[A-Za-z0-9\-._~/?=&%]*$/;

// Só a volta para Shards aceita âncora: os três destinos são fixos.
const RETORNOS_SHARDS = new Set(["/planos#shards", "/plans#shards", "/planes#shards"]);

export function safeInternalPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 200) return null;
  return INTERNAL_PATH.test(value) || RETORNOS_SHARDS.has(value) ? value : null;
}
