import { describe, expect, it } from "vitest";
import { LIGA_TABS, principalTabDefs, type TopBarTabFlags } from "./top-bar-tabs";

// O estado de hoje: loja ligada; liga, sala de voz e Ranked com PRO desligados.
const HOJE: TopBarTabFlags = { showRankedComPro: false, showLoja: true, showLiga: false, showTimesTorneios: false, showSala: false };
const hrefs = (flags: Partial<TopBarTabFlags> = {}) => principalTabDefs({ ...HOJE, ...flags }).map((d) => d.href);

describe("abas principais do topbar", () => {
  it("Partidas e Ranking ficam juntos, inclusive com a busca pausada", () => {
    expect(hrefs()).toEqual(["/meta", "/liga", "/partidas", "/ranking", "/loja", "/fila"]);
  });

  it("a Liga vem logo depois da Meta, com qualquer flag", () => {
    for (const showLiga of [true, false]) {
      const list = hrefs({ showLiga });
      expect(list.indexOf("/liga")).toBe(list.indexOf("/meta") + 1);
    }
  });

  it("Fila e Loja seguem a flag loja (sem loja não há fila da party)", () => {
    expect(hrefs({ showLoja: false })).not.toContain("/fila");
    expect(hrefs({ showLoja: false })).not.toContain("/loja");
    expect(hrefs({ showLoja: false, showRankedComPro: true })).not.toContain("/loja");
  });

  it("a Fila vem logo depois da Loja", () => {
    const list = hrefs();
    expect(list.indexOf("/fila")).toBe(list.indexOf("/loja") + 1);
  });

  it("mantém Subir MMR preso à flag ranked_com_pro, antes de tudo", () => {
    expect(hrefs({ showRankedComPro: true })[0]).toBe("/ranked-com-pro");
    expect(hrefs({ showRankedComPro: true })[1]).toBe("/meta");
    expect(hrefs()).not.toContain("/ranked-com-pro");
  });

  it("o Find pode ficar ligado com Times e Torneios escondidos", () => {
    expect([...LIGA_TABS].sort()).toEqual(["times", "torneios"]);
    expect(hrefs({ showLiga: true, showTimesTorneios: false })).toEqual(hrefs());
  });

  it("Times e Torneios aparecem só com a chave própria e a Liga ligada", () => {
    expect(hrefs({ showLiga: false, showTimesTorneios: true })).toEqual(hrefs());
    expect(hrefs({ showLiga: true, showTimesTorneios: true }).slice(-2)).toEqual(["/times", "/torneios"]);
  });

  it("a Sala de voz vem logo depois da Liga, só com a flag sala_voz", () => {
    expect(hrefs()).not.toContain("/sala");
    const list = hrefs({ showSala: true });
    expect(list.indexOf("/sala")).toBe(list.indexOf("/liga") + 1);
  });

  it("o Battlepass não é aba de navegação: vive na placa dourada da direita (PPA, 02/12/2026)", () => {
    const tudoLigado = { showRankedComPro: true, showLoja: true, showLiga: true, showTimesTorneios: true, showSala: true, ...{ showBattlepass: true } };
    expect(principalTabDefs(tudoLigado).map((d) => d.href)).not.toContain("/planos");
    expect(principalTabDefs(tudoLigado).map((d) => d.key)).not.toContain("battlepass");
  });

  it("Partidas, Ranking e Meta não mudam com nenhuma flag", () => {
    for (const showRankedComPro of [true, false]) {
      for (const showLoja of [true, false]) {
        for (const showLiga of [true, false]) {
          for (const showSala of [true, false]) {
            const list = hrefs({ showRankedComPro, showLoja, showLiga, showSala });
            expect(list.filter((h) => h === "/partidas" || h === "/meta" || h === "/ranking")).toEqual(["/meta", "/partidas", "/ranking"]);
          }
        }
      }
    }
  });
});
