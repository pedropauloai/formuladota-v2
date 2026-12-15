import { localizePath } from "@/i18n/pathnames";

/** Depois de entrar ou vincular a Steam, volta para a mesma seção, no idioma em que a pessoa estava. */
export function linkDeEntradaDosShards(passo: "login" | "steam", locale: string): string {
  const destino = `${localizePath("/planos", locale)}#shards`;
  const entrada = passo === "login" ? "/login" : localizePath("/vincular/steam", locale);
  return `${entrada}?next=${encodeURIComponent(destino)}`;
}
