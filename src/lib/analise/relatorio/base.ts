// O que as regras dividem: montar a constatação com os campos certos e ler números com segurança.

import type { Constatacao, Grupo, RegraId, ValorMedida } from "./tipos";

type Raw = Record<string, unknown>;

export const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
export const isRaw = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);
export const umaCasa = (n: number): number => Math.round(n * 10) / 10;
export const duasCasas = (n: number): number => Math.round(n * 100) / 100;
export const entre0e1 = (n: number): number => Math.max(0, Math.min(1, n));

interface Partes {
  id: string;
  regra: RegraId;
  grupo: Grupo;
  segundo?: number | null;
  ouro?: number | null;
  tempo?: number | null;
  intensidade?: number;
  medida: Record<string, ValorMedida>;
  texto: string;
}

function montar(tipo: Constatacao["tipo"], p: Partes): Constatacao {
  return {
    id: p.id,
    regra: p.regra,
    grupo: p.grupo,
    tipo,
    segundo: p.segundo === undefined || p.segundo === null ? null : Math.round(p.segundo),
    ouro: p.ouro === undefined || p.ouro === null ? null : Math.max(0, Math.round(p.ouro)),
    tempo: p.tempo === undefined || p.tempo === null ? null : Math.max(0, Math.round(p.tempo)),
    intensidade: entre0e1(p.intensidade ?? 0.5),
    medida: p.medida,
    texto: p.texto,
  };
}

export const erro = (p: Partes): Constatacao => montar("erro", p);
export const acerto = (p: Partes): Constatacao => montar("acerto", p);
