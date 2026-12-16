// Links e navegação por eventos da página dedicada de replay.
// Puro: sem rede, sem banco, sem React. Testado em replay-links.test.ts.
//
// A página dedicada é /partida/historico/<id>/replay — o replay NÃO mora mais
// numa aba da partida. O formato do link (decisão a confirmar com o Pedro,
// plano §2.3 passo 1, adaptado da aba para a página dedicada):
//   /partida/historico/<dota_match_id>/replay?t=<segundos>&heroi=<indice 0-9>
// Valor inválido é ignorado (nunca 404): t fora da duração e heroi fora de
// 0–9 são descartados na página, antes de chegarem ao viewer.

export interface ReplayParams {
  /** Segundo inicial do viewer; null = do começo (o modo replay começa no pré-jogo, quando há). */
  t: number | null;
  /** Índice do jogador no placar (0–9); null = sem foco. */
  heroi: number | null;
}

function inteiro(v: string | string[] | undefined): number | null {
  const s = Array.isArray(v) ? v[0] : v;
  if (s === undefined || s === "") return null;
  if (!/^-?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : null;
}

/** Lê ?t= e ?heroi= da query. Não conhece a duração: o clamp é da página. O t pode ser negativo (o pré-jogo). */
export function parseReplayParams(sp: { t?: string | string[]; heroi?: string | string[] }): ReplayParams {
  const t = inteiro(sp.t);
  const heroi = inteiro(sp.heroi);
  return {
    t: t !== null ? t : null,
    heroi: heroi !== null && heroi >= 0 && heroi <= 9 ? heroi : null,
  };
}

/** Monta o link da página de replay, com instante e herói em foco opcionais. */
export function replayUrl(id: string, opts?: { t?: number | null; heroi?: number | null; origem?: "amostra" | "planos" }): string {
  const base = `/partida/historico/${id}/replay`;
  const q = new URLSearchParams();
  if (opts?.t !== undefined && opts.t !== null) q.set("t", String(Math.round(opts.t)));
  if (opts?.heroi !== undefined && opts.heroi !== null) q.set("heroi", String(opts.heroi));
  if (opts?.origem === "amostra" || opts?.origem === "planos") q.set("origem", opts.origem);
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

/**
 * O "momento que importa": onde abrir o viewer para ver um erro (ou um
 * acontecimento) — alguns segundos ANTES dele, para ver a aproximação e não
 * só o resultado. Padrão 20 s (mesma regra da Fatia 4 / Study).
 */
export function momentoAlvo(segundo: number, antes = 20): number {
  return Math.max(0, segundo - antes);
}

export type EventoKind = "luta" | "morte" | "item" | "objetivo" | "roshan";

export interface EventoAlvo {
  t: number;
  kind: EventoKind;
}

interface EventoFonte {
  fights: readonly { start: number }[];
  deaths: readonly { t: number; victim?: number }[];
  purchases: readonly { t: number; player: number }[];
  objectives: readonly { t: number; kind: string }[];
}

/** O instante em que uma luta começa a ser vista: 5 s antes do início (o mesmo de replay-navigation.ts). */
export function lutaReplayStart(fight: { start: number }): number {
  return Math.max(0, fight.start - 5);
}

function tempos(data: EventoFonte, kinds: readonly EventoKind[], foco?: number | null): EventoAlvo[] {
  const out: EventoAlvo[] = [];
  for (const kind of kinds) {
    if (kind === "luta") for (const f of data.fights) out.push({ t: lutaReplayStart(f), kind });
    else if (kind === "morte") {
      for (const d of data.deaths) {
        if (foco !== undefined && foco !== null && d.victim !== undefined && d.victim !== foco) continue;
        out.push({ t: d.t, kind });
      }
    } else if (kind === "item") {
      for (const p of data.purchases) {
        if (foco !== undefined && foco !== null && p.player !== foco) continue;
        out.push({ t: p.t, kind });
      }
    } else if (kind === "objetivo") {
      for (const o of data.objectives) out.push({ t: o.t, kind });
    } else if (kind === "roshan") {
      for (const o of data.objectives) if (o.kind === "roshan") out.push({ t: o.t, kind });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/**
 * O próximo evento depois de t (estritamente depois, com 1 s de folga para não
 * devolver o instante onde já se está). foco = só eventos do jogador em foco
 * (morte/item); null = todos. null = não há evento depois.
 */
export function proximoEvento(data: EventoFonte, t: number, kinds: readonly EventoKind[], foco?: number | null): EventoAlvo | null {
  for (const e of tempos(data, kinds, foco)) if (e.t > t + 1) return e;
  return null;
}

/** O evento anterior a t (estritamente antes, com 1 s de folga). null = não há antes. */
export function eventoAnterior(data: EventoFonte, t: number, kinds: readonly EventoKind[], foco?: number | null): EventoAlvo | null {
  const antes = tempos(data, kinds, foco).filter((e) => e.t < t - 1);
  return antes[antes.length - 1] ?? null;
}
