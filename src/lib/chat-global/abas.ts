// As abas do chat de baixo: a Global primeiro (quando a chave está ligada), o Grupo (grupo ou party), a Sala e uma por
// conversa individual. O número do botão recolhido soma só as conversas da pessoa: a Global marca a própria aba, sem
// som nem aviso, para o canal de todo mundo não virar um contador que nunca zera.

export type AbaId = "global" | "party" | "lobby" | `dm:${string}`;

export interface Aba {
  id: AbaId;
  tipo: "global" | "party" | "lobby" | "dm";
  /** Nome de quem está do outro lado (só nas conversas individuais; as outras usam o texto da tela). */
  rotulo?: string;
  avatar?: string | null;
  fechavel: boolean;
}

export interface ConversaAberta {
  userId: string;
  name: string;
  avatar: string | null;
}

export function montarAbas(e: { global: boolean; party: boolean; lobby: boolean; dms: ConversaAberta[] }): Aba[] {
  const abas: Aba[] = [];
  if (e.global) abas.push({ id: "global", tipo: "global", fechavel: false });
  if (e.party) abas.push({ id: "party", tipo: "party", fechavel: false });
  if (e.lobby) abas.push({ id: "lobby", tipo: "lobby", fechavel: false });
  for (const d of e.dms) abas.push({ id: `dm:${d.userId}`, tipo: "dm", rotulo: d.name, avatar: d.avatar, fechavel: true });
  return abas;
}

/** A aba escolhida enquanto ela existir; senão, a primeira. */
export function abaAtiva(abas: Aba[], escolhida: string | null): AbaId | null {
  return abas.find((a) => a.id === escolhida)?.id ?? abas[0]?.id ?? null;
}

export function naoLidasDoBotao(naoLidas: Record<string, number>): number {
  return Object.entries(naoLidas).reduce((soma, [aba, n]) => (aba === "global" ? soma : soma + n), 0);
}
