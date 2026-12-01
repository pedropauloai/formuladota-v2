// As cores de cada time no placar, só por token: o verde dos Iluminados (o verde de jogar) e o vermelho dos
// Temidos (o da marca). Todo texto dos Temidos usa o vermelho legível (o da marca fica em 3:1 sobre o painel e
// abaixo disso no lado aceso); o da marca fica nas barras e nas faixas.

export type Team = "radiant" | "dire";

export const TEAMS: readonly Team[] = ["radiant", "dire"];

export const TEAM_NAME_KEY: Record<Team, "teamRadiant" | "teamDire"> = { radiant: "teamRadiant", dire: "teamDire" };

export const TEAM_TEXT: Record<Team, string> = { radiant: "text-play-primary", dire: "text-brand-text" };

export const TEAM_FILL: Record<Team, string> = { radiant: "bg-play-primary", dire: "bg-brand-primary" };

export const TEAM_BORDER: Record<Team, string> = { radiant: "border-play-primary", dire: "border-brand-primary" };

// A faixa do time: a cor acende na esquerda e some, como a faixa de cada time no placar do cliente.
export const TEAM_STRIP: Record<Team, string> = {
  radiant: "bg-[linear-gradient(to_right,var(--color-play-primary-glow),transparent_55%)]",
  dire: "bg-[linear-gradient(to_right,var(--color-brand-primary-glow),transparent_55%)]",
};

/** O resultado do time; null quando a partida não diz quem venceu. */
export function teamWon(team: Team, radiantWin: boolean | null): boolean | null {
  if (radiantWin == null) return null;
  return team === "radiant" ? radiantWin : !radiantWin;
}
