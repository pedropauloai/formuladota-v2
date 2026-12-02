// Quem vê o quê em Minhas partidas: a chave (autoritativa, sem exceção para o admin), o login, o Battlepass, a Steam e
// o relatório grátis (uma vez, para quem nunca teve relatório). Regra pura: a página e as ações decidem com isto.

export interface EntradaAcesso {
  chave: boolean;
  logado: boolean;
  assinante: boolean;
  temSteam: boolean;
  /** Relatórios guardados da pessoa (grátis ou de quando assinava). */
  relatorios: number;
  temGratis: boolean;
}

export type EstadoAcesso =
  | { tipo: "desligada" }
  | { tipo: "visitante" }
  | { tipo: "sem_steam" }
  | { tipo: "assinante" }
  | { tipo: "sem_assinatura"; gratis: "disponivel" | "usado" | "sem_steam" };

export function estadoDeAcesso(e: EntradaAcesso): EstadoAcesso {
  if (!e.chave) return { tipo: "desligada" };
  if (!e.logado) return { tipo: "visitante" };
  if (e.assinante) return e.temSteam ? { tipo: "assinante" } : { tipo: "sem_steam" };
  if (e.temGratis || e.relatorios > 0) return { tipo: "sem_assinatura", gratis: "usado" };
  return { tipo: "sem_assinatura", gratis: e.temSteam ? "disponivel" : "sem_steam" };
}

/** O assinante abre todos os relatórios dele; quem não assina, só o grátis. */
export function podeVerRelatorio(estado: EstadoAcesso, relatorio: { gratis: boolean } | null): boolean {
  if (estado.tipo === "assinante") return true;
  if (estado.tipo === "sem_assinatura") return relatorio?.gratis === true;
  return false;
}
