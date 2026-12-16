import { momentoAlvo } from "@/lib/dota/timeline/replay-links";
import type { TimelineData, TimelinePlayer } from "@/lib/dota/timeline/types";
import { EXEMPLO_PUBLICO_RELATORIO as exemplo } from "./exemplo-publico";
import { METAS } from "./metas";
import type { MomentoDoRelatorio } from "./replay";

type Leitura =
  | { tipo: "morte"; fora: number | null; autor: TimelinePlayer | null; assistentes: TimelinePlayer[] }
  | { tipo: "farm"; ouro: number; meta: number | null; depois: number | null };

/** Só lê as séries do placar. Uma falha na leitura não gera informação fictícia. */
export function lerLance(data: TimelineData, foco: number, lance: MomentoDoRelatorio): Leitura | null {
  const heroi = data.players[foco];
  if (!heroi || lance.time > data.durationSec) return null;
  if (lance.key === "farm") {
    const serie = data.series.gold?.[foco];
    const ouro = serie?.[10], vinte = serie?.[20];
    if (lance.time !== 600 || ouro === undefined || !Number.isFinite(ouro)) return null;
    const depois = data.durationSec >= 1200 && vinte !== undefined && Number.isFinite(vinte) ? vinte - ouro : null;
    return { tipo: "farm", ouro, depois, meta: heroi.role ? METAS[heroi.role].dez : null };
  }
  const mortes = data.deaths.filter(d => d.t === lance.time);
  const morte = mortes.find(d => d.victim === foco);
  if (!morte) return null;
  const autor = morte.killer === null ? null : data.players[morte.killer] ?? null;
  // A série de assistências só guarda o segundo. Com duas mortes, não sabemos a qual atribuir a assistência.
  const assistentes = autor && mortes.length === 1 && data.deathsComplete
    ? data.players.filter(p => p.team !== heroi.team && p.index !== autor.index && data.assists[p.index]?.includes(lance.time))
    : [];
  return { tipo: "morte", fora: morte.timeDead, autor, assistentes };
}

/** O recorte público é editorial: só vale nesta partida, com Tinker no slot correto. */
export function amostraInterativa(data: TimelineData, t: number | null, heroi: number | null) {
  const foco = exemplo.indiceReplay;
  if (data.matchId !== exemplo.id || data.players[foco]?.heroId !== 34 || (heroi !== null && heroi !== foco)) return null;
  const momentos: MomentoDoRelatorio[] = [
    { key: "morte", time: 501, start: momentoAlvo(501) },
    { key: "farm", time: exemplo.seg, start: momentoAlvo(exemplo.seg) },
  ];
  if (momentos.some(m => !lerLance(data, foco, m))) return null;
  const alvo = t === null ? momentos[0] : momentos.find(m => t >= m.start && t <= m.time);
  // Um link para outro instante abre o visualizador normal, sem forçar o destaque.
  if (!alvo) return null;
  return { foco, momentos, inicio: t ?? alvo.start };
}
