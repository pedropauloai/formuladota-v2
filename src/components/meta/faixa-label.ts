// O nome de cada faixa na tela, com os nomes oficiais das medalhas no idioma de quem lê (ranks.dota).

import { getTranslations } from "next-intl/server";
import type { Faixa } from "@/lib/dota/hero-meta/faixas";

export async function faixaLabels(): Promise<Record<Faixa, string>> {
  const [t, medal] = await Promise.all([getTranslations("meta"), getTranslations("ranks.dota")]);
  const pair = (a: string, b: string) => t("faixaPair", { a, b });
  return {
    imm: medal("immortal"),
    di: pair(medal("divine"), medal("immortal")),
    la: pair(medal("legend"), medal("ancient")),
    ca: pair(medal("crusader"), medal("archon")),
    hg: pair(medal("herald"), medal("guardian")),
  };
}
