// A troca de herói na ficha (/meta/[herói]): o outro herói abre na mesma faixa, na mesma aba e na mesma função, se
// ela for uma função de verdade dele (10% ou mais das partidas dele na faixa); se não for, na que ele mais joga.
// Lógica pura.

import type { Faixa } from "@/lib/dota/hero-meta/faixas";
import { heroHref, type HeroTab } from "@/lib/dota/hero-meta/url-state";

export interface TrocaDeHeroi {
  faixa: Faixa;
  position: number;
  tab: HeroTab;
  /** As funções de verdade de cada herói na faixa, da mais jogada para a menos (id do herói como chave). */
  funcoes: Readonly<Record<number, readonly number[]>>;
}

/** Sem partida do herói na faixa não há o que escolher: fica a função de agora. */
export function funcaoNaTroca(funcoesDoAlvo: readonly number[] | undefined, atual: number): number {
  if (!funcoesDoAlvo?.length || funcoesDoAlvo.includes(atual)) return atual;
  return funcoesDoAlvo[0] ?? atual;
}

export function trocaHref(slug: string, heroId: number, troca: TrocaDeHeroi): string {
  const position = funcaoNaTroca(troca.funcoes[heroId], troca.position);
  return heroHref(slug, { position, faixa: troca.faixa, tab: troca.tab }, {});
}
