// Regras de patrimônio por tempo (o KPI da Fórmula do MMR): as metas da Fórmula aos 10 minutos e de 10 a 20, o ouro por
// minuto da partida quando não há a análise do replay, e a rota aos 10 minutos contra o adversário direto (core).

import { acerto, entre0e1, erro } from "./base";
import type { Ficha } from "./ficha";
import { nomeDoHeroi } from "./nomes";
import { TEXTO } from "./textos";
import type { Constatacao } from "./tipos";

/** As metas da Fórmula: core 5.000 aos 10 e 10.000 aos 20 (500 de ouro por minuto); suporte, a metade. */
export const METAS = {
  core: { dez: 5000, ritmo: 5000, gpm: 500 },
  suporte: { dez: 2500, ritmo: 2500, gpm: 250 },
} as const;

/** Patrimônio aos 10 minutos contra o adversário da rota: a partir disso vira constatação (uma onda e meia). */
export const ROTA_DIFERENCA = 600;
/** Last hits aos 10 minutos contra o adversário da rota. */
export const LH_DIFERENCA = 10;
/** Ouro de uma criatura de rota, em média: o custo estimado de cada last hit a menos. */
export const OURO_POR_CRIATURA = 40;

export function regraFarm(f: Ficha): Constatacao[] {
  const ouro = f.linha?.series.gold?.[f.index];
  if (!ouro || ouro.length <= 10) return [];
  const meta = METAS[f.funcao];
  const v10 = ouro[10] ?? 0;
  const out: Constatacao[] = [
    v10 < meta.dez
      ? erro({ id: "farm_10", regra: "farm_10", grupo: "farm", segundo: 600, ouro: meta.dez - v10, intensidade: (meta.dez - v10) / meta.dez, medida: { ouro: v10, meta: meta.dez }, texto: TEXTO.farm10Erro(v10, meta.dez, f.funcao) })
      : acerto({ id: "farm_10", regra: "farm_10", grupo: "farm", segundo: 600, ouro: v10 - meta.dez, intensidade: (v10 - meta.dez) / meta.dez, medida: { ouro: v10, meta: meta.dez }, texto: TEXTO.farm10Acerto(v10, meta.dez, f.funcao) }),
  ];
  if (ouro.length <= 20 || f.duracaoS < 20 * 60) return out;
  const v20 = ouro[20] ?? 0;
  const ganho = v20 - v10;
  const medida = { ganho, meta: meta.ritmo, ouro20: v20 };
  out.push(
    ganho < meta.ritmo
      ? erro({ id: "farm_ritmo", regra: "farm_ritmo", grupo: "farm", segundo: 1200, ouro: meta.ritmo - ganho, intensidade: (meta.ritmo - ganho) / meta.ritmo, medida, texto: TEXTO.ritmoErro(ganho, meta.ritmo) })
      : acerto({ id: "farm_ritmo", regra: "farm_ritmo", grupo: "farm", segundo: 1200, ouro: ganho - meta.ritmo, intensidade: (ganho - meta.ritmo) / meta.ritmo, medida, texto: TEXTO.ritmoAcerto(ganho, meta.ritmo) })
  );
  return out;
}

/** Sem a análise do replay não há ouro por minuto ao longo da partida: vale o GPM final contra a meta da Fórmula. */
export function regraGpm(f: Ficha): Constatacao[] {
  if (f.analisada || f.gpm === null || f.minutos <= 0) return [];
  const meta = METAS[f.funcao].gpm;
  const diferenca = Math.round((f.gpm - meta) * f.minutos);
  const medida = { gpm: f.gpm, meta };
  if (f.gpm < meta) {
    return [erro({ id: "farm_gpm", regra: "farm_gpm", grupo: "farm", ouro: -diferenca, intensidade: (meta - f.gpm) / meta, medida, texto: TEXTO.gpmErro(f.gpm, meta, f.funcao, f.minutos, -diferenca) })];
  }
  return [acerto({ id: "farm_gpm", regra: "farm_gpm", grupo: "farm", ouro: diferenca, intensidade: entre0e1((f.gpm - meta) / meta), medida, texto: TEXTO.gpmAcerto(f.gpm, meta, f.funcao) })];
}

/** Rota aos 10 minutos (só core): patrimônio e last hits contra o adversário direto da rota. */
export function regraRota(f: Ficha): Constatacao[] {
  const linha = f.linha;
  const adversario = linha?.players[f.index]?.laneOpponent ?? null;
  if (!linha || f.funcao !== "core" || adversario === null) return [];
  const heroiAdv = linha.players[adversario]?.heroId ?? 0;
  const nomeAdv = nomeDoHeroi(heroiAdv);
  const out: Constatacao[] = [];
  const patrimonio = linha.series.networth ?? linha.series.gold;
  const meu = patrimonio?.[f.index]?.[10];
  const dele = patrimonio?.[adversario]?.[10];
  if (meu !== undefined && dele !== undefined && Math.abs(meu - dele) >= ROTA_DIFERENCA) {
    const diff = Math.abs(meu - dele);
    const base = { id: "rota_10", regra: "rota_10" as const, grupo: "rota" as const, segundo: 600, ouro: diff, intensidade: diff / 3000, medida: { adversario: heroiAdv, meu, dele } };
    out.push(meu < dele ? erro({ ...base, texto: TEXTO.rotaErro(nomeAdv, diff) }) : acerto({ ...base, texto: TEXTO.rotaAcerto(nomeAdv, diff) }));
  }
  const lhMeu = linha.series.lh?.[f.index]?.[10];
  const lhDele = linha.series.lh?.[adversario]?.[10];
  if (lhMeu !== undefined && lhDele !== undefined && Math.abs(lhMeu - lhDele) >= LH_DIFERENCA) {
    const custo = Math.abs(lhMeu - lhDele) * OURO_POR_CRIATURA;
    const base = { id: "lh_10", regra: "lh_10" as const, grupo: "rota" as const, segundo: 600, ouro: custo, intensidade: Math.abs(lhMeu - lhDele) / 40, medida: { adversario: heroiAdv, meu: lhMeu, dele: lhDele } };
    out.push(lhMeu < lhDele ? erro({ ...base, texto: TEXTO.lhErro(nomeAdv, lhMeu, lhDele, custo) }) : acerto({ ...base, texto: TEXTO.lhAcerto(nomeAdv, lhMeu, lhDele) }));
  }
  return out;
}
