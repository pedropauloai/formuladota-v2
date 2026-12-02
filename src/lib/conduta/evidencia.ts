// Evidência automática de uma partida da liga (spec, "Evidência automática"), a partir do que o cron das partidas
// grava do OpenDota: a saída marcada pela Valve, o registro de conexão, o chat e o ouro de venda de itens.
// Regra pura; quem pune é a escada (degraus.ts), e só abandono, AFK e desconexão punem sozinhos.

import { SAIDA, type ConfigConduta, type Motivo } from "./regras";
import { acharPalavras, type ListaDePalavras } from "./palavras";

export interface JogadorDaPartida {
  /** null = jogador sem conta no site: não há a quem punir. */
  userId: string | null;
  playerSlot: number;
  leaverStatus: number | null;
  /** Partes do raw_opendota usadas aqui. */
  raw: { connection_log?: unknown; gold_reasons?: unknown; duration?: unknown } | null;
}

export type TipoEvidencia = "saida_valve" | "desconexao" | "chat" | "venda_itens";

export interface Evidencia {
  userId: string;
  tipo: TipoEvidencia;
  motivo: Motivo;
  /** true = pune sozinha pela escada; false = vai para a fila do admin. */
  automatica: boolean;
  detalhe: Record<string, unknown>;
}

const ORDEM: Record<TipoEvidencia, number> = { saida_valve: 0, desconexao: 1, chat: 2, venda_itens: 3 };
const MAX_MENSAGENS = 20;
// gold_reasons da Valve: o motivo 6 é o ouro que voltou da venda de itens.
const OURO_DE_VENDA = "6";

const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const registro = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** Segundos fora da partida somando cada queda até a volta; queda sem volta conta até o fim da partida. */
export function segundosDesconectado(log: unknown, duracao: number | null): { segundos: number; quedas: number } {
  if (!Array.isArray(log)) return { segundos: 0, quedas: 0 };
  const eventos = log
    .map(registro)
    .filter((e): e is Record<string, unknown> => e !== null && numero(e.time) !== null && (e.event === "disconnect" || e.event === "reconnect"))
    .sort((a, b) => (a.time as number) - (b.time as number));
  let segundos = 0;
  let quedas = 0;
  let desde: number | null = null;
  for (const e of eventos) {
    const t = e.time as number;
    if (e.event === "disconnect" && desde === null) {
      desde = t;
      quedas += 1;
    } else if (e.event === "reconnect" && desde !== null) {
      segundos += t - desde;
      desde = null;
    }
  }
  if (desde !== null && duracao !== null && duracao > desde) segundos += duracao - desde;
  return { segundos, quedas };
}

function daSaida(userId: string, saida: number | null): Evidencia | null {
  const base = { userId, tipo: "saida_valve" as const, detalhe: { saida } };
  if (saida === SAIDA.desconectadoDemais || saida === SAIDA.abandonou) return { ...base, motivo: "abandono", automatica: true };
  if (saida === SAIDA.afk) return { ...base, motivo: "afk", automatica: true };
  if (saida === SAIDA.desconectadoSemAbandono) return { ...base, motivo: "desconexao", automatica: true };
  // Não entrou na partida: a Valve não conta como abandono, então o PPA decide.
  if (saida === SAIDA.nuncaConectou || saida === SAIDA.nuncaConectouDemais) return { ...base, motivo: "abandono", automatica: false };
  return null;
}

function doJogador(j: JogadorDaPartida & { userId: string }, config: ConfigConduta): Evidencia[] {
  const out: Evidencia[] = [];
  const saida = daSaida(j.userId, j.leaverStatus);
  if (saida) out.push(saida);
  // Quem tem saída marcada já está coberto por ela: a desconexão só conta para quem terminou a partida.
  if (j.leaverStatus === null || j.leaverStatus === SAIDA.nenhuma) {
    const { segundos, quedas } = segundosDesconectado(j.raw?.connection_log, numero(j.raw?.duration));
    if (segundos >= config.desconexaoMinimaSegundos) {
      out.push({ userId: j.userId, tipo: "desconexao", motivo: "desconexao", automatica: true, detalhe: { segundos, quedas } });
    }
  }
  const ouro = numero(registro(j.raw?.gold_reasons)?.[OURO_DE_VENDA]);
  if (ouro !== null && ouro >= config.vendaItensMinima) {
    out.push({ userId: j.userId, tipo: "venda_itens", motivo: "destruir_item", automatica: false, detalhe: { ouro } });
  }
  return out;
}

/** player_slot da mensagem; sem ele, o slot de 0 a 9 (0 a 4 Iluminados, 5 a 9 Temidos). */
function slotDaMensagem(m: Record<string, unknown>): number | null {
  const ps = numero(m.player_slot);
  if (ps !== null) return ps;
  const s = numero(m.slot);
  if (s === null || s < 0 || s > 9) return null;
  return s < 5 ? s : 128 + (s - 5);
}

type MensagemMarcada = { tempo: number | null; texto: string; palavras: string[] };

function mensagensMarcadas(chat: unknown, lista: ListaDePalavras): Map<number, MensagemMarcada[]> {
  const porSlot = new Map<number, MensagemMarcada[]>();
  // Só o chat escrito: a roda de frases (chatwheel) é texto pronto do jogo.
  for (const m of (Array.isArray(chat) ? chat : []).map(registro)) {
    if (!m || m.type !== "chat" || typeof m.key !== "string") continue;
    const slot = slotDaMensagem(m);
    const palavras = slot === null ? [] : acharPalavras(m.key, lista);
    if (slot === null || palavras.length === 0) continue;
    const doSlot = porSlot.get(slot) ?? [];
    doSlot.push({ tempo: numero(m.time), texto: m.key, palavras });
    porSlot.set(slot, doSlot);
  }
  return porSlot;
}

export function extrairEvidencias(entrada: {
  jogadores: JogadorDaPartida[];
  chat: unknown;
  config: ConfigConduta;
  lista: ListaDePalavras;
}): Evidencia[] {
  const comConta = entrada.jogadores.filter((j): j is JogadorDaPartida & { userId: string } => j.userId !== null);
  const marcadas: { slot: number; e: Evidencia }[] = comConta.flatMap((j) => doJogador(j, entrada.config).map((e) => ({ slot: j.playerSlot, e })));
  const porSlot = new Map(comConta.map((j) => [j.playerSlot, j.userId]));
  for (const [slot, mensagens] of mensagensMarcadas(entrada.chat, entrada.lista)) {
    const userId = porSlot.get(slot);
    if (!userId) continue;
    marcadas.push({
      slot,
      e: { userId, tipo: "chat", motivo: "comunicacao_toxica", automatica: false, detalhe: { mensagens: mensagens.slice(0, MAX_MENSAGENS) } },
    });
  }
  return marcadas.sort((a, b) => a.slot - b.slot || ORDEM[a.e.tipo] - ORDEM[b.e.tipo]).map((x) => x.e);
}
