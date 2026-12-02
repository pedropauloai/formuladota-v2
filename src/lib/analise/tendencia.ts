// A tendência de Minhas partidas: vitória por herói e por posição, ouro e experiência por minuto e a nota de desempenho
// do motor de MMR, a partir dos resumos das partidas (ranked importadas e lobbies do site). Regra pura.

export interface PartidaDaTendencia {
  /** ID da partida na Valve. */
  id: string;
  fonte: "ranked" | "liga";
  heroiId: number;
  vitoria: boolean | null;
  inicio: string;
  gpm: number | null;
  xpm: number | null;
  nota: number | null;
  posicao: number | null;
}

export interface LinhaDeTendencia {
  /** O herói (id da Valve) ou a posição (1 a 5). */
  chave: number;
  partidas: number;
  vitorias: number;
  derrotas: number;
  /** Vitórias sobre as partidas com resultado; null sem resultado. */
  taxa: number | null;
  gpm: number | null;
  xpm: number | null;
  nota: number | null;
}

export interface PontoDaSerie {
  id: string;
  gpm: number | null;
  xpm: number | null;
  vitoria: boolean | null;
}

export interface Tendencia extends Omit<LinhaDeTendencia, "chave"> {
  porHeroi: LinhaDeTendencia[];
  porPosicao: LinhaDeTendencia[];
  /** As mais recentes, da mais antiga para a mais nova (o gráfico lê da esquerda para a direita). */
  serie: PontoDaSerie[];
}

const media = (valores: (number | null)[]): number | null => {
  const com = valores.filter((v): v is number => v !== null && Number.isFinite(v));
  return com.length === 0 ? null : com.reduce((s, v) => s + v, 0) / com.length;
};
const arredondada = (v: number | null): number | null => (v === null ? null : Math.round(v));

function linha(chave: number, partidas: PartidaDaTendencia[]): LinhaDeTendencia {
  const vitorias = partidas.filter((p) => p.vitoria === true).length;
  const derrotas = partidas.filter((p) => p.vitoria === false).length;
  return {
    chave,
    partidas: partidas.length,
    vitorias,
    derrotas,
    taxa: vitorias + derrotas === 0 ? null : vitorias / (vitorias + derrotas),
    gpm: arredondada(media(partidas.map((p) => p.gpm))),
    xpm: arredondada(media(partidas.map((p) => p.xpm))),
    nota: media(partidas.map((p) => p.nota)),
  };
}

function agrupar(partidas: PartidaDaTendencia[], chaveDe: (p: PartidaDaTendencia) => number | null): Map<number, PartidaDaTendencia[]> {
  const grupos = new Map<number, PartidaDaTendencia[]>();
  for (const p of partidas) {
    const chave = chaveDe(p);
    if (chave === null) continue;
    grupos.set(chave, [...(grupos.get(chave) ?? []), p]);
  }
  return grupos;
}

export function tendenciaDe(partidas: PartidaDaTendencia[], opts: { herois?: number; serie?: number } = {}): Tendencia {
  const { chave: _chave, ...geral } = linha(0, partidas);
  void _chave;
  const porHeroi = [...agrupar(partidas, (p) => p.heroiId).entries()]
    .map(([heroi, lista]) => linha(heroi, lista))
    .sort((a, b) => b.partidas - a.partidas || b.vitorias - a.vitorias || a.chave - b.chave)
    .slice(0, opts.herois ?? 8);
  const porPosicao = [...agrupar(partidas, (p) => p.posicao).entries()].map(([pos, lista]) => linha(pos, lista)).sort((a, b) => a.chave - b.chave);
  const serie = [...partidas]
    .sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))
    .slice(-(opts.serie ?? 20))
    .map((p) => ({ id: p.id, gpm: p.gpm, xpm: p.xpm, vitoria: p.vitoria }));
  return { ...geral, porHeroi, porPosicao, serie };
}
