// Enquete da Liga do FORMULADOTA: as regras puras (sem banco nem Next), testadas em liga.test.ts.
// A coluna direita mostra Sim, Talvez e Não; depois do voto aparece quantos disseram Sim e a barra
// até a meta. Banco em server.ts; voto na server action src/actions/enquete.ts.
// Desde 02/12/2026 o Sim de quem está logado põe o nick e a foto na lista pública de quem quer jogar
// (migration 260): só para quem votou vendo o aviso, porque o voto antigo não dizia isso.

export { ENQUETE_LIGA, ENQUETE_LIGA_ANTIGA } from "./chave";

/** A liga volta com 50 "Sim" (pedido do Pedro em 19/11/2026). */
export const META_LIGA = 50;

/**
 * Versão do aviso "votando Sim, seu nick e sua foto entram na lista", gravada com o aceite (prova de qual texto
 * a pessoa viu). Mudou o texto do aviso (messages, chave listaAviso), muda a versão.
 */
export const AVISO_LISTA = "liga-2026-12-02";

/** Uma pessoa da lista pública: só o que a função quem_quer_jogar devolve. */
export interface QuemQuerJogar {
  nick: string;
  foto: string | null;
}

export const RESPOSTAS = ["sim", "talvez", "nao"] as const;
export type Resposta = (typeof RESPOSTAS)[number];

export interface Contagem {
  sim: number;
  talvez: number;
  nao: number;
}

/** O que a tela recebe. Talvez e Não só chegam para o admin; para os demais vêm null. */
export interface EnqueteEstado {
  minha: Resposta | null;
  sim: number;
  talvez: number | null;
  nao: number | null;
  /** Quem vê está na lista pública (Sim pela conta, com o aviso aceito). Visitante: sempre false. */
  naLista: boolean;
}

export function isResposta(valor: unknown): valor is Resposta {
  return typeof valor === "string" && (RESPOSTAS as readonly string[]).includes(valor);
}

/** Recorta a contagem para quem está vendo: só o admin leva Talvez e Não. */
export function estadoParaQuemVe(
  contagem: Contagem,
  minha: Resposta | null,
  isAdmin: boolean,
  naLista = false
): EnqueteEstado {
  return {
    minha,
    sim: contagem.sim,
    talvez: isAdmin ? contagem.talvez : null,
    nao: isAdmin ? contagem.nao : null,
    naLista: naLista && minha === "sim",
  };
}

/**
 * Voto otimista: marca a resposta nova e passa o voto da resposta antiga para ela na contagem visível. Logado, o Sim
 * dado com o aviso na tela põe a pessoa na lista; qualquer outra resposta tira.
 */
export function aplicarVoto(estado: EnqueteEstado, resposta: Resposta, logado = false): EnqueteEstado {
  if (estado.minha === resposta) return estado;
  const delta = (r: Resposta) => (r === resposta ? 1 : 0) - (r === estado.minha ? 1 : 0);
  const mover = (valor: number | null, r: Resposta) => (valor === null ? null : Math.max(0, valor + delta(r)));
  return {
    minha: resposta,
    sim: Math.max(0, estado.sim + delta("sim")),
    talvez: mover(estado.talvez, "talvez"),
    nao: mover(estado.nao, "nao"),
    naLista: logado && resposta === "sim",
  };
}

/** Entra na lista quem já votou Sim pela conta (o voto de antes do aviso); a contagem não muda. */
export function entrarNaLista(estado: EnqueteEstado): EnqueteEstado {
  return estado.minha === "sim" ? { ...estado, naLista: true } : estado;
}

/** Tira o nome da lista e mantém o voto. */
export function sairDaLista(estado: EnqueteEstado): EnqueteEstado {
  return { ...estado, naLista: false };
}

/** Quem vê está na lista: o voto da conta é Sim e tem o aceite gravado. O do aparelho nunca põe ninguém na lista. */
export function naListaDeQuemVe(
  linhas: { voter_key: string; answer: string; lista_publica_em?: string | null }[],
  chaveConta: string | null
): boolean {
  if (!chaveConta) return false;
  const voto = linhas.find((l) => l.voter_key === chaveConta);
  return voto?.answer === "sim" && typeof voto.lista_publica_em === "string" && voto.lista_publica_em.length > 0;
}

/** Linha da lista vinda do banco: descarta o que não tem nick (a função sempre manda, mas a tela não confia). */
export function lerQuemQuerJogar(linhas: unknown): QuemQuerJogar[] {
  if (!Array.isArray(linhas)) return [];
  return linhas.flatMap((linha): QuemQuerJogar[] => {
    if (!linha || typeof linha !== "object") return [];
    const { nick, foto } = linha as Record<string, unknown>;
    if (typeof nick !== "string" || nick.trim() === "") return [];
    return [{ nick: nick.trim(), foto: typeof foto === "string" && foto.startsWith("https://") ? foto : null }];
  });
}

/** Largura da barra em %: arredonda para baixo (nunca mostra mais do que tem) e para em 100. */
export function progressoDaMeta(sim: number, meta: number = META_LIGA): number {
  if (meta <= 0 || sim <= 0) return 0;
  return Math.min(100, Math.floor((sim * 100) / meta));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Id do aparelho guardado no cookie; fora do formato é ignorado e o visitante ganha um novo. */
export function lerIdDoAparelho(valor: string | null | undefined): string | null {
  return valor && UUID.test(valor) ? valor : null;
}

/** Chave do voto, no formato que o check da migration 180 exige: a conta ou o aparelho. */
export function chaveDoVoto(quem: { userId: string } | { aparelhoId: string }): string {
  return "userId" in quem ? `u:${quem.userId}` : `d:${quem.aparelhoId}`;
}

/** O voto que vale para quem vê: o da conta; sem ele, o que o aparelho deu antes de entrar. */
export function votoDeQuemVe(
  linhas: { voter_key: string; answer: string }[],
  chaveConta: string | null,
  chaveAparelho: string | null
): Resposta | null {
  const resposta = (chave: string | null) => (chave ? linhas.find((l) => l.voter_key === chave)?.answer : undefined);
  const valor = resposta(chaveConta) ?? resposta(chaveAparelho);
  return isResposta(valor) ? valor : null;
}
