// Quem vê o quê na /overlay: a chave não existe (a página é aberta), o login e o Battlepass.
// Regra pura: a página e a rota de download decidem com isto — nunca no navegador.

export type EstadoOverlay = "visitante" | "semAssinatura" | "assinante";

export interface EntradaOverlay {
  logado: boolean;
  assinante: boolean;
}

export function estadoOverlay(e: EntradaOverlay): EstadoOverlay {
  if (!e.logado) return "visitante";
  if (!e.assinante) return "semAssinatura";
  return "assinante";
}

/** Só o assinante baixa: o visitante entra, o logado sem assinar vai para os planos. */
export function podeBaixarOverlay(estado: EstadoOverlay): boolean {
  return estado === "assinante";
}
