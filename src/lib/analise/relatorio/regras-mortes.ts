// Regras das paradas no box: as mortes sem luta por perto (agrupadas por janela de 10 minutos, com o ouro perdido, o
// entregue ao inimigo e o farm parado) e a recompra (morreu de novo em seguida, ou o time fez objetivo logo depois).

import type { DeathStop, ObjectiveKind } from "@/lib/dota/timeline/types";
import { acerto, erro } from "./base";
import type { Ficha } from "./ficha";
import { TEXTO, trechoDaJanela } from "./textos";
import type { Constatacao } from "./tipos";

/** A morte a até 5 s de uma luta conta como da luta (a OpenDota marca a luta pelas mortes). */
const MARGEM_DA_LUTA = 5;
/** Morreu até 60 s depois de recomprar: a recompra não serviu. */
export const RECOMPRA_MORTE_S = 60;
/** O time fez objetivo até 120 s depois da recompra: recompra com objetivo. */
export const RECOMPRA_OBJETIVO_S = 120;

const janelaDe = (t: number): number => Math.min(4, Math.floor(Math.max(0, t) / 600));

function somaOuNull(mortes: DeathStop[], valor: (d: DeathStop) => number | null): number | null {
  const conhecidos = mortes.map(valor).filter((v): v is number => v !== null);
  return conhecidos.length === 0 ? null : conhecidos.reduce((s, v) => s + v, 0);
}

function morteDaJanela(janela: number, mortes: DeathStop[]): Constatacao {
  const segundos = mortes.map((d) => d.t);
  const custo = somaOuNull(mortes, (d) => d.price);
  const fora = somaOuNull(mortes, (d) => d.timeDead) ?? 0;
  return erro({
    id: `morte:${janela}`,
    regra: "morte",
    grupo: "morte",
    segundo: segundos[0] ?? 0,
    ouro: custo,
    tempo: fora,
    intensidade: Math.min(1, mortes.length / 4),
    medida: {
      mortes: mortes.length,
      segundos,
      ouroPerdido: somaOuNull(mortes, (d) => d.goldLost),
      ouroEntregue: somaOuNull(mortes, (d) => d.goldFed),
      farmParado: somaOuNull(mortes, (d) => d.missedFarm),
    },
    texto: TEXTO.morte(segundos, trechoDaJanela(janela), custo, fora),
  });
}

export function regraMortes(f: Ficha): Constatacao[] {
  const linha = f.linha;
  if (!linha) return [];
  const minhas = linha.deaths.filter((d) => d.victim === f.index);
  const soltas = minhas.filter((d) => !linha.fights.some((l) => d.t >= l.start - MARGEM_DA_LUTA && d.t <= l.end + MARGEM_DA_LUTA));
  const janelas = new Map<number, DeathStop[]>();
  for (const d of soltas) janelas.set(janelaDe(d.t), [...(janelas.get(janelaDe(d.t)) ?? []), d]);
  const out = [...janelas.entries()].sort(([a], [b]) => a - b).map(([janela, mortes]) => morteDaJanela(janela, mortes));
  if (f.duracaoS >= 600 && !minhas.some((d) => d.t < 600)) {
    out.push(acerto({ id: "rota_sem_morte", regra: "rota_sem_morte", grupo: "morte", segundo: 600, intensidade: 0.5, medida: { mortes: 0 }, texto: TEXTO.rotaSemMorte() }));
  }
  return out;
}

const OBJETIVO: Partial<Record<ObjectiveKind, string>> = {
  building: "derrubou uma construção inimiga",
  roshan: "matou o Roshan",
};

/** O preço da recompra no jogo: 200 + patrimônio / 13, com o patrimônio do minuto da recompra. */
export function precoDaRecompra(patrimonio: number): number {
  return Math.round(200 + patrimonio / 13);
}

export function regraRecompra(f: Ficha): Constatacao[] {
  const linha = f.linha;
  if (!linha) return [];
  const mortes = linha.deaths.filter((d) => d.victim === f.index);
  const patrimonio = linha.series.networth?.[f.index] ?? linha.series.gold?.[f.index] ?? [];
  return linha.buybacks
    .filter((b) => b.player === f.index)
    .flatMap((b): Constatacao[] => {
      const id = `recompra:${b.t}`;
      const morte = mortes.find((d) => d.t > b.t && d.t <= b.t + RECOMPRA_MORTE_S);
      if (morte) {
        const preco = precoDaRecompra(patrimonio[Math.min(Math.floor(b.t / 60), patrimonio.length - 1)] ?? 0);
        const custo = preco + (morte.price ?? 0);
        const depois = morte.t - b.t;
        return [erro({ id, regra: "recompra", grupo: "recompra", segundo: b.t, ouro: custo, intensidade: 1 - depois / RECOMPRA_MORTE_S, medida: { preco, morteDepois: depois }, texto: TEXTO.recompraErro(b.t, depois, custo) })];
      }
      const objetivo = linha.objectives.find((o) => o.team === f.time && o.kind !== "firstblood" && o.t >= b.t && o.t <= b.t + RECOMPRA_OBJETIVO_S);
      if (!objetivo) return [];
      const feito = OBJETIVO[objetivo.kind] ?? "fez objetivo";
      return [acerto({ id, regra: "recompra", grupo: "recompra", segundo: b.t, intensidade: 0.5, medida: { objetivo: objetivo.kind, objetivoDepois: objetivo.t - b.t }, texto: TEXTO.recompraAcerto(b.t, feito) })];
    });
}
