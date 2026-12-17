import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { buildTimeline, sourceFromMatch } from "@/lib/dota/timeline/build";
import { amostraInterativa } from "@/lib/analise/relatorio/painel-replay";
import liga from "@/lib/analise/relatorio/__fixtures__/liga-8876899542.json";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { Lances, LeituraDoLance } from "./replay-lances";

const data = buildTimeline(sourceFromMatch(liga, new Map()))!;
const { foco: focus, momentos: moments } = amostraInterativa(data, null, null)!;
const active = moments[0]!;

describe("lances da mesma partida no relatório público e no particular", () => {
  it.each([["pt", pt], ["en", en], ["es", es]] as const)("reserva a orientação sobre o TP para a amostra em %s", (locale, messages) => {
    const r = messages.minhasPartidas;
    function painel(sample?: boolean) {
      const props = { data, focus, active, sample };
      const provider: ComponentProps<typeof NextIntlClientProvider> = {
        locale, timeZone: "America/Sao_Paulo", messages: { minhasPartidas: r, linhaTempo: messages.linhaTempo },
        children: [
          createElement(Lances, { ...props, key: "lances", moments, onSelect: () => {} }),
          createElement(LeituraDoLance, { ...props, key: "leitura", onReview: () => {}, onSeek: () => {} }),
        ],
      };
      return renderToStaticMarkup(createElement(NextIntlClientProvider, provider));
    }
    const amostra = painel(true);
    expect(amostra).toContain(r.replayBottomDeath);
    expect(amostra).toContain(r.replayCheckRotation);
    expect(amostra).not.toContain(r.replayOff);
    const particular = painel();
    expect(particular).toContain(r.replayDeath);
    expect(particular).toContain(r.replayCheck);
    expect(particular).not.toContain(r.replayCheckRotation);
    expect(particular).not.toContain(r.replayBottomDeath);
  });
});
