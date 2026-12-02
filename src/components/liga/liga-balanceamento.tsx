// O balanceamento: a regra em três parágrafos e a ilustração viva das 126 divisões. Os textos da ilustração vão
// prontos do servidor (os com número vão como molde, que o navegador preenche ao sortear outra partida).

import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { DivisaoAoVivo } from "./divisao-ao-vivo";
import type { TextosDaDivisao } from "./divisao-pecas";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "./layout";

export async function LigaBalanceamento() {
  const t = await getTranslations("liga");
  const textos: TextosDaDivisao = {
    fila: t("balFila"),
    divisoes: t("balDivisoes"),
    valida: t("balValida"),
    invalida: t("balInvalida"),
    escolhida: t("balEscolhida"),
    semRegra: t("balSemRegra"),
    iluminados: t("balIluminados"),
    temidos: t("balTemidos"),
    chance: t("balChance"),
    diferenca: t.raw("balDiferenca") as string,
    outra: t("balOutra"),
    forte1: t("balForte1"),
    forte2: t("balForte2"),
    forteDica: t.raw("balForteDica") as string,
    exemplo: t("balExemplo"),
    resumo: t.raw("balResumo") as string,
  };
  return (
    <section aria-labelledby="liga-balanceamento" className={cn(WRAP, "space-y-6")}>
      <header className="space-y-3">
        <h2 id="liga-balanceamento" className={SECTION_TITLE}>{t("balTitulo")}</h2>
        <div className="grid gap-3 lg:grid-cols-3">
          <p className={SECTION_LEAD}>{t("balTexto1")}</p>
          <p className={SECTION_LEAD}>{t("balTexto2")}</p>
          <p className={SECTION_LEAD}>{t("balTexto3")}</p>
        </div>
      </header>
      <DivisaoAoVivo textos={textos} />
    </section>
  );
}
