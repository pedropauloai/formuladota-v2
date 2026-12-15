/** Só desenvolvimento habilitado explicitamente, com o banco apontando para loopback. */
export function tracadoPreviewEnabled(mode: string | undefined, flag: string | undefined, endpoint: string | undefined) {
  if (mode !== "development" || flag !== "1" || !endpoint) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === "http:"
      && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
      && !url.username
      && !url.password;
  } catch {
    return false;
  }
}
