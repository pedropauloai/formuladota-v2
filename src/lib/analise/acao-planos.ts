import type { EstadoAcesso } from "@/lib/analise/acesso";
import { PAGINA_RELATORIO, VINCULAR_STEAM_PARA_RELATORIO } from "@/lib/analise/retorno-relatorio";

export type AcaoRelatorioGratis =
  | { tipo: "testar"; href: typeof PAGINA_RELATORIO }
  | { tipo: "vincular"; href: typeof VINCULAR_STEAM_PARA_RELATORIO }
  | { tipo: "abrir"; href: `/minhas-partidas/${string}` };

export async function acaoRelatorioGratis(
  estado: EstadoAcesso,
  lerGratis: () => Promise<string | null>,
): Promise<AcaoRelatorioGratis | null> {
  if (estado.tipo === "visitante") return { tipo: "testar", href: PAGINA_RELATORIO };
  if (estado.tipo !== "lista" && estado.tipo !== "sem_assinatura") return null;
  if (estado.gratis === "disponivel") return { tipo: "testar", href: PAGINA_RELATORIO };

  // Só procura o relatório já criado da própria conta. Nunca oferece gerar outro após uma falha.
  try {
    const id = await lerGratis();
    if (id && /^\d{6,15}$/.test(id)) return { tipo: "abrir", href: `/minhas-partidas/${id}` };
  } catch {
    return null;
  }
  return estado.gratis === "sem_steam" ? { tipo: "vincular", href: VINCULAR_STEAM_PARA_RELATORIO } : null;
}
