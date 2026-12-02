// A lista das ranked de uma conta na OpenDota (/players/{conta}/matches): o pedido e a leitura da resposta. Regra pura:
// o servidor pede com isto e o teste confere com a resposta real.

import { ANALISE } from "./config";

/** A fila ranqueada do Dota na OpenDota; normal, turbo e lobby de terceiros ficam de fora. */
export const RANKED_LOBBY_TYPE = 7;

// Os campos que o resumo da lista usa (a OpenDota manda só os pedidos, mais o ID, o slot, o resultado e a duração).
const CAMPOS = ["hero_id", "start_time", "kills", "deaths", "assists", "gold_per_min", "xp_per_min", "last_hits", "version", "leaver_status"];

export interface RankedDaLista {
  dotaMatchId: number;
  playerSlot: number;
  heroId: number;
  vitoria: boolean | null;
  /** Início em segundos desde 1970, como a OpenDota manda. */
  inicio: number;
  duracaoS: number;
  abates: number;
  mortes: number;
  assistencias: number;
  gpm: number | null;
  xpm: number | null;
  lastHits: number | null;
  /** A OpenDota já tem a análise do replay (o campo version só vem depois dela). */
  analisada: boolean;
}

export function listaPath(accountId: number, opts: { limite?: number; dias?: number } = {}): string {
  const q = new URLSearchParams({
    lobby_type: String(RANKED_LOBBY_TYPE),
    limit: String(opts.limite ?? ANALISE.listaLimite),
    date: String(opts.dias ?? ANALISE.listaDias),
  });
  for (const campo of CAMPOS) q.append("project", campo);
  return `/players/${accountId}/matches?${q.toString()}`;
}

/** Iluminados vencem com radiant_win; Temidos, sem ele. Sem o resultado, null. */
export function vitoriaDe(playerSlot: number, radiantWin: boolean | null | undefined): boolean | null {
  if (typeof radiantWin !== "boolean") return null;
  return playerSlot < 128 ? radiantWin : !radiantWin;
}

const inteiro = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null);

function lerItem(v: unknown): RankedDaLista | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  const id = inteiro(r.match_id);
  const slot = inteiro(r.player_slot);
  const heroi = inteiro(r.hero_id);
  const inicio = inteiro(r.start_time);
  const duracao = inteiro(r.duration);
  if (!id || id <= 0 || slot === null || slot < 0 || !heroi || !inicio || !duracao || duracao <= 0) return null;
  if (r.lobby_type !== undefined && r.lobby_type !== RANKED_LOBBY_TYPE) return null;
  return {
    dotaMatchId: id,
    playerSlot: slot,
    heroId: heroi,
    vitoria: vitoriaDe(slot, typeof r.radiant_win === "boolean" ? r.radiant_win : null),
    inicio,
    duracaoS: duracao,
    abates: Math.max(0, inteiro(r.kills) ?? 0),
    mortes: Math.max(0, inteiro(r.deaths) ?? 0),
    assistencias: Math.max(0, inteiro(r.assists) ?? 0),
    gpm: inteiro(r.gold_per_min),
    xpm: inteiro(r.xp_per_min),
    lastHits: inteiro(r.last_hits),
    analisada: inteiro(r.version) !== null,
  };
}

/** As ranked da resposta, da mais nova para a mais antiga, sem repetida e sem item torto. */
export function lerLista(raw: unknown): RankedDaLista[] {
  if (!Array.isArray(raw)) return [];
  const porId = new Map<number, RankedDaLista>();
  for (const v of raw) {
    const item = lerItem(v);
    if (item && !porId.has(item.dotaMatchId)) porId.set(item.dotaMatchId, item);
  }
  return [...porId.values()].sort((a, b) => b.inicio - a.inicio || b.dotaMatchId - a.dotaMatchId);
}
