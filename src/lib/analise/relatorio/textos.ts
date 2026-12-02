// Os textos fixos do Relatório FORMULADOTA, na voz dele (Fórmula do MMR e doutrina: o relógio é o juiz, patrimônio por
// tempo, jogar junto, a culpa nunca é do outro). Cada função recebe os números da constatação; nada aqui decide regra.
// Números em português (2.106, 0,31) e tempo no relógio da partida (15:51). Sem travessão e sem emoji.

import type { Funcao } from "../resumo";

export const ouro = (n: number): string => Math.round(n).toLocaleString("pt-BR");
export const decimal = (n: number, casas = 1): string => n.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });

/** O segundo no relógio da partida: 15:51, e -0:28 antes da largada. */
export function relogio(segundo: number): string {
  const sinal = segundo < 0 ? "-" : "";
  const s = Math.abs(Math.round(segundo));
  return `${sinal}${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const lista = (segundos: number[]): string => segundos.map(relogio).join(", ");
const daFuncao = (f: Funcao): string => (f === "core" ? "core" : "suporte");
const vezes = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`;

export const TEXTO = {
  farm10Erro: (v: number, meta: number, f: Funcao) =>
    `Aos 10 minutos você tinha ${ouro(v)} de ouro. A Fórmula pede ${ouro(meta)} para ${daFuncao(f)}: faltaram ${ouro(meta - v)}. O relógio é o juiz da corrida.`,
  farm10Acerto: (v: number, meta: number, f: Funcao) =>
    `Aos 10 minutos você tinha ${ouro(v)} de ouro, ${ouro(v - meta)} acima da meta da Fórmula para ${daFuncao(f)}. Largada de quem entende a corrida.`,
  ritmoErro: (ganho: number, meta: number) =>
    `Dos 10 aos 20 minutos você fez ${ouro(ganho)} de ouro. A Fórmula pede ${ouro(meta)} nesse trecho: a distância para a meta cresceu ${ouro(meta - ganho)}.`,
  ritmoAcerto: (ganho: number, meta: number) =>
    `Dos 10 aos 20 minutos você fez ${ouro(ganho)} de ouro, acima dos ${ouro(meta)} que a Fórmula pede nesse trecho. Ritmo de corrida.`,
  gpmErro: (gpm: number, meta: number, f: Funcao, minutos: number, falta: number) =>
    `Você fechou a partida com ${ouro(gpm)} de ouro por minuto. A Fórmula pede ${ouro(meta)} para ${daFuncao(f)}: em ${Math.round(minutos)} minutos, ficaram ${ouro(falta)} de ouro no mapa.`,
  gpmAcerto: (gpm: number, meta: number, f: Funcao) => `${ouro(gpm)} de ouro por minuto na partida, acima dos ${ouro(meta)} da Fórmula para ${daFuncao(f)}.`,
  morte: (segundos: number[], trecho: string, custo: number | null, fora: number) => {
    const preco = custo === null ? "" : ` Custo: ${ouro(custo)} de ouro entre o que você perdeu, o que entregou ao inimigo e o farm parado`;
    if (segundos.length === 1) return `Morreu aos ${relogio(segundos[0] ?? 0)} sem luta por perto.${preco}${preco ? ` em ${fora} segundos fora.` : ""}`;
    return `Morreu ${segundos.length} vezes ${trecho} sem luta por perto (${lista(segundos)}).${preco}${preco ? "." : ""}`;
  },
  rotaSemMorte: () => "Nenhuma morte nos 10 primeiros minutos: você chegou inteiro ao meio do jogo.",
  lutaPerdida: (segundos: number[], custo: number) =>
    segundos.length === 1
      ? `O time perdeu a luta dos ${relogio(segundos[0] ?? 0)} sem você, e você estava vivo: ${ouro(custo)} de ouro de diferença para o inimigo. Dota se joga junto.`
      : `O time perdeu ${segundos.length} lutas sem você, e você estava vivo (${lista(segundos)}): ${ouro(custo)} de ouro de diferença para o inimigo. Dota se joga junto.`,
  lutaPresenca: (pct: number) => `Você esteve em ${Math.round(pct * 100)}% das lutas do time. É assim que se joga junto.`,
  rotaErro: (heroi: string, diff: number) => `Rota perdida para ${heroi}: aos 10 minutos, ${ouro(diff)} de patrimônio atrás.`,
  rotaAcerto: (heroi: string, diff: number) => `Rota ganha contra ${heroi}: aos 10 minutos, ${ouro(diff)} de patrimônio à frente.`,
  lhErro: (heroi: string, meu: number, dele: number, custo: number) =>
    `Aos 10 minutos, ${meu} last hits contra ${dele} de ${heroi}: ${dele - meu} criaturas a menos, uns ${ouro(custo)} de ouro.`,
  lhAcerto: (heroi: string, meu: number, dele: number) => `Aos 10 minutos, ${meu} last hits contra ${dele} de ${heroi}: ${meu - dele} criaturas a mais.`,
  visaoErro: (obs: number, sen: number, minutos: number, taxa: number) =>
    `Como suporte, ${vezes(obs, "Ward", "Wards")} e ${vezes(sen, "Sentry", "Sentries")} em ${Math.round(minutos)} minutos (${decimal(taxa, 2)} por minuto). Sem visão o time joga no escuro, e quem dá o primeiro tiro é o inimigo.`,
  visaoAcerto: (obs: number, sen: number, minutos: number) =>
    `${vezes(obs, "Ward", "Wards")} e ${vezes(sen, "Sentry", "Sentries")} em ${Math.round(minutos)} minutos: o time jogou com visão.`,
  recompraErro: (t: number, depois: number, custo: number) =>
    `Recomprou aos ${relogio(t)} e morreu de novo ${depois} segundos depois. Custo: ${ouro(custo)} de ouro entre a recompra e a morte. Recompra é para objetivo.`,
  recompraAcerto: (t: number, objetivo: string) => `Recomprou aos ${relogio(t)} e o time ${objetivo} logo depois: recompra com objetivo.`,
  itemErro: (item: string, minuto: number, heroi: string, posicao: number, meta: number, atraso: number) =>
    `${item} aos ${decimal(minuto)} min. Na sua faixa, quem joga de ${heroi} na posição ${posicao} costuma ter aos ${decimal(meta)} min (mediana): ${decimal(atraso)} min de atraso.`,
  itemAcerto: (item: string, minuto: number, meta: number, adiantado: number) =>
    `${item} aos ${decimal(minuto)} min, ${decimal(adiantado)} min antes da mediana da sua faixa (${decimal(meta)} min).`,
  medianaErro: (stat: string, valor: string, pct: number, heroi: string, mediana: string | null, custo: number | null) =>
    `${stat} de ${valor}: abaixo de ${100 - Math.round(pct * 100)}% dos jogadores de ${heroi}${mediana ? ` (mediana de ${mediana})` : ""}${custo ? `, ${ouro(custo)} de ouro a menos que a mediana na partida` : ""}. A comparação é com todas as medalhas.`,
  medianaAcerto: (stat: string, valor: string, pct: number, heroi: string) =>
    `${stat} de ${valor}: acima de ${Math.round(pct * 100)}% dos jogadores de ${heroi}.`,
  notaAcerto: (nota: number, f: Funcao) => `Nota de desempenho ${decimal(nota, 2)} no motor de MMR do FORMULADOTA: acima do esperado para ${daFuncao(f)}.`,
  notaErro: (nota: number, f: Funcao) =>
    `Nota de desempenho ${decimal(nota, 2)} no motor de MMR do FORMULADOTA: abaixo do esperado para ${daFuncao(f)}. Faça o básico da função; a consequência vem.`,
};

/** O trecho da janela de 10 minutos das mortes. */
export function trechoDaJanela(janela: number): string {
  if (janela === 0) return "antes dos 10 min";
  if (janela >= 4) return "depois dos 40 min";
  return `entre ${janela * 10} e ${janela * 10 + 10} min`;
}

export const NOME_DA_ESTATISTICA: Record<string, string> = {
  gold_per_min: "Ouro por minuto",
  xp_per_min: "Experiência por minuto",
  last_hits_per_min: "Last hits por minuto",
  hero_damage_per_min: "Dano em heróis por minuto",
  tower_damage: "Dano em torres",
  hero_healing_per_min: "Cura em heróis por minuto",
};

export const TAREFA = {
  farm: (total: number, meta10: number) =>
    `O farm custou ${ouro(total)} de ouro nesta partida. Na próxima, olhe o relógio aos 10 minutos: a meta é ${ouro(meta10)} de ouro. Limpe a onda, puxe o campo e volte, sem parar.`,
  morte: (total: number) =>
    `As mortes sem luta por perto custaram ${ouro(total)} de ouro nesta partida. Na próxima, antes de farmar longe, conte quem do inimigo sumiu do mapa e ande com o TP pronto.`,
  luta: (total: number) => `O time perdeu ${ouro(total)} de ouro em lutas sem você. Na próxima, esteja com o time antes da luta começar: quem chega depois só assiste.`,
  rota: (total: number) =>
    `A rota custou ${ouro(total)} de ouro. Na próxima, jogue os 9 primeiros creeps: level 2 antes do adversário, sem puxar e sem cortar a onda.`,
  visao: () => "Na próxima partida, Ward na mão sempre que tiver no estoque: meta de 1 a cada 2 minutos.",
  recompra: (total: number) => `A recompra sem objetivo custou ${ouro(total)} de ouro. Na próxima, guarde o ouro da recompra para a luta que decide a partida.`,
  item: (item: string, meta: number) => `Na próxima partida, planeje ${item} para o minuto ${decimal(meta)}: rota de farm sem pausa até ele.`,
  mediana: (stat: string) => `Na próxima partida, cuide do seu número mais fraco nesta: ${stat.toLowerCase()}. O relógio é o juiz.`,
  nota: () => "Na próxima partida, faça o básico da função: a consequência vem.",
  manter: () =>
    "Nenhum erro com custo nesta partida. Na próxima, repita a mesma rota de farm e o mesmo cuidado com o mapa: constância é o que sobe MMR.",
};
