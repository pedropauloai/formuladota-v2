// Regras de jogar junto: as lutas grandes que o time perdeu sem a pessoa (estando viva) e a presença nas lutas, e a
// visão do suporte (Ward e Sentry por minuto).

import type { DeathStop } from "@/lib/dota/timeline/types";
import { acerto, duasCasas, entre0e1, erro, isRaw, num } from "./base";
import type { Ficha } from "./ficha";
import { TEXTO } from "./textos";
import type { Constatacao } from "./tipos";

/** Luta grande: 3 mortes ou mais (a régua da OpenDota para marcar luta). */
const MORTES_NA_LUTA = 3;
export const PRESENCA_ACERTO = 0.7;
/** Ward e Sentry por minuto do suporte: abaixo disso é erro, a partir do outro é acerto. */
export const VISAO_ERRO = 0.3;
export const VISAO_ACERTO = 0.5;
/** Sem o tempo da morte, conta 30 s fora. */
const FORA_SEM_TEMPO = 30;

type Raw = Record<string, unknown>;

function presente(p: Raw | undefined): boolean {
  if (!p) return false;
  const matou = isRaw(p.killed) && Object.keys(p.killed).length > 0;
  return (num(p.damage) ?? 0) > 0 || (num(p.healing) ?? 0) > 0 || (num(p.deaths) ?? 0) > 0 || matou;
}

const mortoEm = (mortes: DeathStop[], t: number): boolean => mortes.some((d) => d.t <= t && d.t + (d.timeDead ?? FORA_SEM_TEMPO) >= t);

interface LutaPerdida {
  inicio: number;
  ouro: number;
}

/** O ouro que o time da pessoa ganhou na luta menos o do inimigo; null quando a luta não tem os 10 jogadores. */
function saldoDoTime(f: Ficha, jogadores: Raw[]): number | null {
  if (jogadores.length !== f.timesOriginais.length) return null;
  return jogadores.reduce((s, p, k) => s + (f.timesOriginais[k] === f.time ? 1 : -1) * (num(p.gold_delta) ?? 0), 0);
}

function lutasPerdidasSemMim(f: Ficha): LutaPerdida[] {
  const mortes = f.linha?.deaths.filter((d) => d.victim === f.index) ?? [];
  return f.lutas.flatMap((luta) => {
    const inicio = num(luta.start);
    const jogadores = Array.isArray(luta.players) ? luta.players.filter(isRaw) : [];
    const saldo = saldoDoTime(f, jogadores);
    if (inicio === null || (num(luta.deaths) ?? 0) < MORTES_NA_LUTA || saldo === null || saldo >= 0) return [];
    if (presente(jogadores[f.ordemOriginal]) || mortoEm(mortes, inicio)) return [];
    return [{ inicio, ouro: -saldo }];
  });
}

export function regraLutas(f: Ficha): Constatacao[] {
  const out: Constatacao[] = [];
  const presenca = num(f.eu.teamfight_participation);
  if (presenca !== null && presenca >= PRESENCA_ACERTO) {
    out.push(acerto({ id: "luta_presenca", regra: "luta_presenca", grupo: "luta", intensidade: (presenca - PRESENCA_ACERTO) / (1 - PRESENCA_ACERTO), medida: { presenca: duasCasas(presenca) }, texto: TEXTO.lutaPresenca(presenca) }));
  }
  if (!f.linha) return out;
  const perdidas = lutasPerdidasSemMim(f);
  if (perdidas.length === 0) return out;
  const segundos = perdidas.map((l) => l.inicio);
  const custo = perdidas.reduce((s, l) => s + l.ouro, 0);
  out.push(erro({ id: "luta_perdida", regra: "luta_perdida", grupo: "luta", segundo: segundos[0], ouro: custo, intensidade: Math.min(1, perdidas.length / 3), medida: { lutas: perdidas.length, segundos }, texto: TEXTO.lutaPerdida(segundos, custo) }));
  return out;
}

export function regraVisao(f: Ficha): Constatacao[] {
  const obs = num(f.eu.obs_placed);
  const sen = num(f.eu.sen_placed);
  if (f.funcao !== "suporte" || !f.analisada || f.minutos <= 0 || (obs === null && sen === null)) return [];
  const wards = obs ?? 0;
  const sentries = sen ?? 0;
  const taxa = (wards + sentries) / f.minutos;
  const medida = { wards, sentries, porMinuto: duasCasas(taxa) };
  if (taxa < VISAO_ERRO) {
    return [erro({ id: "visao", regra: "visao", grupo: "visao", intensidade: 1 - taxa / VISAO_ERRO, medida, texto: TEXTO.visaoErro(wards, sentries, f.minutos, taxa) })];
  }
  if (taxa >= VISAO_ACERTO) {
    return [acerto({ id: "visao", regra: "visao", grupo: "visao", intensidade: entre0e1((taxa - VISAO_ACERTO) / VISAO_ACERTO), medida, texto: TEXTO.visaoAcerto(wards, sentries, f.minutos) })];
  }
  return [];
}
