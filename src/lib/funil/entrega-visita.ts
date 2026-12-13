// O HTTPS sozinho não distingue uma prévia do domínio publicado.
const PROD_HOSTS = new Set(["formuladota.com.br", "www.formuladota.com.br"]);
export function isNonProductionVisit(...urls: URL[]) {
  return !urls.every((url) => url.protocol === "https:" && !url.port && PROD_HOSTS.has(url.hostname));
}

export function visitWriteResult(...errors: unknown[]): "gravada" | "falhou" {
  return errors.some(Boolean) ? "falhou" : "gravada";
}

export function createVisitDelivery(storage: { rememberPath: (path: string) => void }) {
  const inFlight = new Set<string>();
  return async (path: string, send: () => Promise<Response>) => {
    if (inFlight.has(path)) return;
    inFlight.add(path);
    try {
      const response = await send();
      if (response.ok && response.headers.get("x-visita") === "gravada") storage.rememberPath(path);
    } catch {
      // Sem confirmação, a próxima visita ao caminho pode tentar de novo.
    } finally {
      inFlight.delete(path);
    }
  };
}

