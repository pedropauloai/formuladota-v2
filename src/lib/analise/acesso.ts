// Quem vê o quê em Minhas partidas: a chave (autoritativa, sem exceção para o admin), o login, o Battlepass, a Steam e
// o relatório grátis (uma vez, para quem nunca teve relatório). Regra pura: a página e as ações decidem com isto.
//
// A lista simples é aberta (Opção B, 06/12/2026): quem está logado com a Steam vinculada vê as ranked da conta, mesmo
// sem assinar — a lista é o gancho de aquisição (o dado bruto já é público na OpenDota). Só o Relatório, a tendência e
// a análise ao vivo continuam exclusivos do assinante.

export interface EntradaAcesso {
  chave: boolean;
  logado: boolean;
  assinante: boolean;
  temSteam: boolean;
  /** Relatórios guardados da pessoa (grátis ou de quando assinava). */
  relatorios: number;
  temGratis: boolean;
  leituraFalhou?: boolean;
}

export type EstadoAcesso =
  | { tipo: "desligada" }
  | { tipo: "visitante" }
  | { tipo: "indisponivel" }
  | { tipo: "sem_steam" }
  | { tipo: "assinante" }
  | { tipo: "lista"; gratis: "disponivel" | "usado" }
  | { tipo: "sem_assinatura"; gratis: "disponivel" | "usado" | "sem_steam" };

export function estadoDeAcesso(e: EntradaAcesso): EstadoAcesso {
  if (!e.chave) return { tipo: "desligada" };
  if (!e.logado) return { tipo: "visitante" };
  if (e.leituraFalhou) return { tipo: "indisponivel" };
  if (e.assinante) return e.temSteam ? { tipo: "assinante" } : { tipo: "sem_steam" };
  if (!e.temSteam) return { tipo: "sem_assinatura", gratis: "sem_steam" };
  // Logado com a Steam e sem assinar: vê a lista simples. O grátis continua valendo uma vez.
  return { tipo: "lista", gratis: e.temGratis || e.relatorios > 0 ? "usado" : "disponivel" };
}

/** O assinante abre todos os relatórios dele; quem não assina, só o grátis. */
export function podeVerRelatorio(estado: EstadoAcesso, relatorio: { gratis: boolean } | null): boolean {
  if (estado.tipo === "assinante") return true;
  if (estado.tipo === "sem_assinatura" || estado.tipo === "lista") return relatorio?.gratis === true;
  return false;
}
