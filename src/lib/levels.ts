// Helpers do sistema de nível (0–30). Desde 01/12/2026 a faixa (Novato a Místico) não aparece mais
// como medalha na tela: TIER_CONFIG e getTierForLevel seguem só para a cor do anel do avatar e para o
// mérito dos cosméticos (src/lib/cosmetics.ts). O nível e o XP até o próximo vêm de xpNoNivel.

import {
  Sprout,
  GraduationCap,
  Gauge,
  Zap,
  Flame,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

export type Tier =
  | "novato"
  | "aprendiz"
  | "piloto"
  | "as"
  | "lendario"
  | "mistico";

export interface TierConfig {
  label: string;
  icon: LucideIcon;
  color: string;
  bgGradient: string;
  /** Gradient sólido pra progress bar (não translúcido) */
  progressBar: string;
  /** Cor do ring quando este tier está "current" */
  ringColor: string;
  borderColor: string;
  levels: [number, number];
}

/**
 * Cores por banda = escada de MATERIAIS (decisão Pedro 2026-06-12):
 * ferro → bronze → prata → ouro → ouro brilhante → vermelho brand.
 * Substitui o arco-íris antigo (sky/emerald/violet/orange/rose — cores cruas
 * proibidas pelo DESIGN_LANGUAGE). Mesma gramática das medalhas HONOR e do
 * cliente Dota: todo gamer lê "bronze < prata < ouro" sem legenda.
 * Tokens: --color-metal-* e família gold em globals.css; brand pro topo.
 */
export const TIER_CONFIG: Record<Tier, TierConfig> = {
  novato: {
    // 0–5: ainda não provou conhecimento da doutrina. Sem medalha.
    label: "Novato",
    icon: Sprout,
    color: "text-metal-iron",
    bgGradient: "from-metal-iron/15 to-metal-iron/5",
    progressBar: "from-metal-iron/80 to-metal-iron",
    ringColor: "ring-metal-iron/50",
    borderColor: "border-metal-iron/40",
    levels: [1, 5],
  },
  aprendiz: {
    // 6–11: completou a verificação de doutrina+metodologia = doutrinado.
    label: "Aprendiz",
    icon: GraduationCap,
    color: "text-metal-bronze",
    bgGradient: "from-metal-bronze/15 to-metal-bronze/5",
    progressBar: "from-metal-bronze/80 to-metal-bronze",
    ringColor: "ring-metal-bronze/50",
    borderColor: "border-metal-bronze/40",
    levels: [6, 11],
  },
  piloto: {
    // 12–17: aplicando o método nas partidas (Fórmula do Dota de Corrida).
    label: "Piloto",
    icon: Gauge,
    color: "text-metal-silver",
    bgGradient: "from-metal-silver/12 to-metal-silver/5",
    progressBar: "from-metal-silver/80 to-metal-silver",
    ringColor: "ring-metal-silver/50",
    borderColor: "border-metal-silver/40",
    levels: [12, 17],
  },
  as: {
    // 18–24: domínio da pista — piloto virou ás. Entra no OURO.
    label: "Ás",
    icon: Zap,
    color: "text-gold",
    bgGradient: "from-gold/15 to-gold/5",
    progressBar: "from-gold/80 to-gold",
    ringColor: "ring-gold/50",
    borderColor: "border-gold/40",
    levels: [18, 24],
  },
  lendario: {
    // 25–29: referência cultural consolidada (guardião da cultura).
    label: "Lendário",
    icon: Flame,
    color: "text-gold-bright",
    bgGradient: "from-gold-bright/20 to-gold/5",
    progressBar: "from-gold to-gold-bright",
    ringColor: "ring-gold-bright/60",
    borderColor: "border-gold-bright/50",
    levels: [25, 29],
  },
  mistico: {
    // 30: topo do ladder. Único matiz não-metal — o vermelho da marca.
    label: "Místico",
    icon: Sparkles,
    color: "text-brand-primary",
    bgGradient: "from-brand-primary/25 to-brand-primary/5",
    progressBar: "from-brand-primary/80 to-brand-primary",
    ringColor: "ring-brand-primary/60",
    borderColor: "border-brand-primary/50",
    levels: [30, 30],
  },
};

export function getTierForLevel(level: number): Tier {
  if (level <= 5) return "novato";
  if (level <= 11) return "aprendiz";
  if (level <= 17) return "piloto";
  if (level <= 24) return "as";
  if (level <= 29) return "lendario";
  return "mistico";
}

// Espelho da curva de level_thresholds (migration 021): XP cumulativo pra ATINGIR cada
// nível (índice 0 = nível 1, piso 0). Permite calcular a barra de XP no client sem query.
// Nível N ocupa [CUMULATIVE[N-1], CUMULATIVE[N]). Mantém alinhado com o banco.
const LEVEL_CUMULATIVE_XP: number[] = [
  0, 350, 750, 1250, 1850, 2750, 3750, 4850, 6050, 7350, 8750, // 1–11
  10450, 12250, 14150, 16150, 18250, 20450, // 12–17
  22950, 25550, 28250, 31050, 33950, 36950, 40050, // 18–24
  46850, 50850, 55050, 59450, 64050, 72050, // 25–30
];

/**
 * Dado o XP total acumulado, retorna o nível (1-30) e a fração de progresso (0-1)
 * dentro do nível atual rumo ao próximo. Nível 30 = barra cheia.
 */
export function xpProgress(totalXp: number): { level: number; pct: number } {
  let level = 1;
  for (let i = 0; i < LEVEL_CUMULATIVE_XP.length; i++) {
    if (totalXp >= LEVEL_CUMULATIVE_XP[i]!) level = i + 1;
    else break;
  }
  if (level >= 30) return { level: 30, pct: 1 };
  const floor = LEVEL_CUMULATIVE_XP[level - 1]!;
  const ceil = LEVEL_CUMULATIVE_XP[level]!;
  const pct = ceil > floor ? (totalXp - floor) / (ceil - floor) : 0;
  return { level, pct: Math.max(0, Math.min(1, pct)) };
}

/**
 * XP dentro do nível atual e o custo do nível, para a barra "X / Y XP" do /progresso.
 * Mesma conta do anel do avatar (xpProgress), a partir do XP total.
 */
export function xpNoNivel(totalXp: number): { level: number; pct: number; xp: number; custo: number } {
  const { level, pct } = xpProgress(totalXp);
  if (level >= 30) return { level: 30, pct: 1, xp: 0, custo: 0 };
  const piso = LEVEL_CUMULATIVE_XP[level - 1]!;
  const teto = LEVEL_CUMULATIVE_XP[level]!;
  return { level, pct, xp: Math.max(0, totalXp - piso), custo: teto - piso };
}

/** O motivo de cada linha do extrato de XP e Shards (progresso_extrato.origem), como aparece no /progresso. */
export const XP_SOURCE_LABELS: Record<string, string> = {
  saldo_anterior: "Saldo anterior",
  nivel: "Subiu de nível",
  nivel_estorno: "Nível desfeito no reembolso",
  party: "Partida com o PPA",
  compra: "Compra na loja",
  reembolso: "Compra reembolsada",
  marco: "Marco",
  quiz: "Pergunta do quiz",
  legado: "Atividade no site",
  pacote: "Pacote de Shards",
  troca: "Troca de Shards",
  pacote_devolvido: "Pacote devolvido",
  pacote_restituido: "Devolução não concluída",
  battlepass: "Bônus do Battlepass",
};
