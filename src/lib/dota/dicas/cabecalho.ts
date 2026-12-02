// O alto da dica de habilidade, como no jogo: "HABILIDADE: Unidade-alvo", "AFETA: Unidades inimigas", "TIPO DE
// DANO: Mágico", "IGNORA IMUNIDADE A EFEITOS: Não", "DISSIPÁVEL POR: Básicas e poderosas". Os códigos são os do SDK
// da Valve, conferidos contra scripts/npc/heroes (Duelo do Legion Commander, Empalar do Lion).

import type { HabilidadeBruta } from "./bruto";
import type { RotulosValve } from "./localizacao";
import type { CabecalhoHabilidade, TextoValve } from "./tipos";
import { textoValve } from "./valve-texto";

// Bits de AbilityBehavior que entram no cabeçalho.
const COMPORTAMENTO = { passiva: 2n, semAlvo: 4n, unidade: 8n, ponto: 16n, canalizada: 128n, alternada: 512n, automatica: 4096n, aura: 65536n, vetor: 1073741824n };

function rotuloComportamento(behavior: string, r: RotulosValve["habilidade"]): string | null {
  let bits = 0n;
  try {
    bits = BigInt(behavior || "0");
  } catch {
    return null;
  }
  const tem = (bit: bigint) => (bits & bit) !== 0n;
  const C = COMPORTAMENTO;
  const principal = tem(C.vetor)
    ? tem(C.unidade) ? r.vetorUnidade : r.vetorPonto
    : tem(C.unidade) && tem(C.ponto) ? r.unidadeOuPonto
    : tem(C.unidade) ? r.unidade
    : tem(C.ponto) ? r.ponto
    : tem(C.semAlvo) ? r.semAlvo
    : tem(C.passiva) ? r.passiva
    : null;
  const extras = [tem(C.canalizada) && r.canalizada, tem(C.alternada) && r.alternada, tem(C.automatica) && r.automatica, tem(C.aura) && r.aura];
  const todos = [principal, ...extras].filter((v): v is string => Boolean(v));
  return todos.length ? todos.join(", ") : null;
}

// AbilityUnitTargetType: herói 1, criatura 2, construção 4, mensageiro 16, árvore 64. Time: aliado 1, inimigo 2, os dois 3.
function rotuloAfeta(time: number, tipo: number, a: RotulosValve["afeta"]): string | null {
  if (!time || !tipo) return null;
  const heroi = (tipo & 1) !== 0;
  const unidade = (tipo & 18) !== 0;
  const construcao = (tipo & 4) !== 0;
  const arvore = (tipo & 64) !== 0;
  if (time === 2) {
    if (arvore && heroi && unidade) return a.TreesAndEnemyUnits!;
    if (construcao && heroi) return unidade ? a.EnemyUnitsAndBuildings! : a.EnemyHeroesAndBuildings!;
    if (heroi) return unidade ? a.EnemyUnits! : a.EnemyHero!;
    return unidade ? a.EnemyCreeps! : a.Enemy!;
  }
  if (time === 1) {
    if (construcao && heroi) return unidade ? a.AlliedUnitsAndBuildings! : a.AlliedHeroesAndBuildings!;
    if (heroi) return unidade ? a.AlliedUnits! : a.AlliedHeroes!;
    return unidade ? a.AlliedCreeps! : a.Allies!;
  }
  if (time === 3 && heroi) return unidade ? a.Units! : a.Heroes!;
  return arvore && !heroi && !unidade ? a.Trees! : null;
}

export function cabecalho(raw: HabilidadeBruta, r: RotulosValve): CabecalhoHabilidade[] {
  const valor = (texto: string | null | undefined) => (texto ? textoValve(texto, () => null).trechos : null);
  const dano: Record<number, string> = { 1: r.dano.fisico, 2: r.dano.magico, 4: r.dano.puro, 8: r.dano.remocao };
  const imunidade: Record<number, string> = { 1: r.imunidade.sim, 2: r.imunidade.nao, 3: r.imunidade.sim, 4: r.imunidade.nao, 5: r.imunidade.aliadosSim };
  const dissipavel: Record<number, string> = { 1: r.dissipavel.poderosas, 2: r.dissipavel.basicas, 3: r.dissipavel.nada };
  const linhas: [string, TextoValve | null][] = [
    [r.habilidade.titulo, valor(rotuloComportamento(raw.behavior, r.habilidade))],
    [r.afeta.titulo, valor(rotuloAfeta(raw.target_team, raw.target_type, r.afeta))],
    [r.dano.titulo, valor(dano[raw.damage])],
    [r.imunidade.titulo, valor(imunidade[raw.immunity])],
    [r.dissipavel.titulo, valor(dissipavel[raw.dispellable])],
  ];
  return linhas.flatMap(([rotulo, texto]) => (texto?.length ? [{ rotulo, valor: texto }] : []));
}
