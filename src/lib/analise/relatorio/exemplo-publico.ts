import { localizePath } from "@/i18n/pathnames";

// Partida pública da Liga (7.41). O placar mede o abate em 7:53 e o ouro em 10:00.
// O replay confirma o TP do Rubick em 7:46 e a rede da Naga Siren em 7:50.
export const EXEMPLO_PUBLICO_RELATORIO = {
  id: "8876899542",
  heroi: "Nyx Assassin",
  heroiId: 88,
  posicao: 4,
  indiceReplay: 8,
  morte: 473,
  autorId: 89,
  seg: 600,
  ouro: 2220,
  meta: 2500,
  titulo: "replayBottomDeath",
  pergunta: "replayRisk",
  dica: "replayCheckRotation",
} as const;

// Links já compartilhados continuam na partida original, inclusive ao voltar para Planos.
const EXEMPLO_HISTORICO = {
  id: "9112676726",
  heroiId: 34,
  posicao: 3,
  indiceReplay: 0,
  morte: 501,
  autorId: 77,
  seg: 600,
  ouro: 2730,
  meta: 5000,
  titulo: "replayAmbush",
  pergunta: "replayAdvance",
  dica: "replayCheckTop",
} as const;

const EXEMPLOS = [EXEMPLO_PUBLICO_RELATORIO, EXEMPLO_HISTORICO];

export function exemploDoReplay(id: string) {
  return EXEMPLOS.find(exemplo => exemplo.id === id);
}

/** Contexto fixo da demonstração, sem aceitar um destino fornecido pela URL. */
export function voltaDoReplayDaAmostra(id: string, origem: string | string[] | undefined, locale = "pt"): string | null {
  if (!exemploDoReplay(id)) return null;
  if (origem === "amostra") return "/minhas-partidas";
  return origem === "planos" ? localizePath("/planos", locale) + "#bp-relatorio" : null;
}
