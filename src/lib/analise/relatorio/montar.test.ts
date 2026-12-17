import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseBuildWeek } from "@/lib/dota/hero-meta/stratz-build";
import { assembleBuild } from "@/lib/dota/hero-meta/assemble";
import { EXEMPLO_PUBLICO_RELATORIO } from "./exemplo-publico";
import liga from "./__fixtures__/liga-8876899542.json";
import { metaItensDaBuild } from "./meta-itens";
import { montarRelatorio, resumir } from "./montar";
import { nomeDoItem } from "./nomes";
import { RELATORIO_VERSAO, relatorioSchema, type Constatacao } from "./tipos";

type Raw = Record<string, unknown>;
const fixture = (caminho: string): Raw => JSON.parse(readFileSync(new URL(caminho, import.meta.url), "utf8")) as Raw;
const M1 = fixture("../../dota/__fixtures__/opendota-9112676726-analisada.json");
const M2 = fixture("../../dota/__fixtures__/opendota-9112644603-analisada.json");
const META_MEIO = metaItensDaBuild(assembleBuild(parseBuildWeek(fixture("../../dota/hero-meta/__fixtures__/stratz-build-tinker-mid-di.json"))!, 34));

const EMOJI = /\p{Extended_Pictographic}/u;

describe("metaItensDaBuild", () => {
  it("só os itens núcleo da build da faixa, pela ordem do minuto mediano", () => {
    expect(META_MEIO.map((i) => [i.chave, i.minuto])).toEqual([
      ["kaya", 7],
      ["blink", 11],
      ["aether_lens", 19],
      ["ultimate_scepter", 21],
    ]);
  });
});

describe("montarRelatorio", () => {
  const r = montarRelatorio(M1, 0, { fonte: "ranked" }, { metaItens: META_MEIO, medianas: null });

  it("a amostra pública em Minhas partidas corresponde ao farm medido no replay", () => {
    const e = EXEMPLO_PUBLICO_RELATORIO;
    const amostra = montarRelatorio(liga, e.indiceReplay, { fonte: "liga" }, { metaItens: [], medianas: null });
    expect(amostra.partida).toMatchObject({ id: e.id, heroiId: 88, posicao: 4, funcao: "suporte" });
    expect(amostra.resumo.erros.find((c) => c.id === "farm_10")).toMatchObject({
      segundo: e.seg,
      ouro: e.meta - e.ouro,
      medida: { ouro: e.ouro, meta: e.meta },
    });
  });

  it("o cabeçalho da partida: herói, posição, função, faixa, resultado e nota", () => {
    expect(r.versao).toBe(RELATORIO_VERSAO);
    expect(r.partida).toMatchObject({ id: "9112676726", fonte: "ranked", heroiId: 34, posicao: 3, funcao: "core", faixa: "la", vitoria: false, duracaoS: 3239, analisada: true, kda: [17, 12, 10], gpm: 677, xpm: 1108 });
    expect(r.partida.nota).toBeCloseTo(0.788, 3);
  });

  const BENCH_DIVINE = {
    heroiId: 34,
    funcao: "core" as const,
    bracket: 7 as const,
    rotulo: "Divine" as const,
    stats: {
      gold_per_min: { mediana: 700, p10: 500, p90: 850 },
      hero_damage_per_min: { mediana: 600, p10: 400, p90: 900 },
    },
  };

  it("o comparativo aparece com o benchmark Divine e os valores do jogador, sem tocar no resumo", () => {
    const comBench = montarRelatorio(M1, 0, { fonte: "ranked" }, { metaItens: META_MEIO, medianas: null, benchmarkAltoNivel: BENCH_DIVINE });
    expect(comBench.comparativo?.rotulo).toBe("Divine");
    expect(comBench.comparativo?.bracket).toBe(7);
    expect(comBench.comparativo?.valores.gold_per_min).toBe(677);
    expect(comBench.resumo.erros.map((c) => c.id)).toEqual(r.resumo.erros.map((c) => c.id));
    expect(comBench.resumo.acertos.map((c) => c.id)).toEqual(r.resumo.acertos.map((c) => c.id));
    expect(comBench.resumo.tarefa).toEqual(r.resumo.tarefa);
    expect(comBench.constatacoes).toEqual(r.constatacoes);
    expect(relatorioSchema.safeParse(comBench).success).toBe(true);
  });

  it("sem benchmark, não há comparativo e o relatório é idêntico", () => {
    const semBench = montarRelatorio(M1, 0, { fonte: "ranked" }, { metaItens: META_MEIO, medianas: null });
    expect(semBench.comparativo).toBeUndefined();
    expect(semBench).toEqual(r);
  });

  it("os 3 erros que mais custaram, um de cada grupo, com o minuto e o custo", () => {
    expect(r.resumo.erros.map((c) => [c.id, c.segundo, c.ouro])).toEqual([
      ["morte:4", 2817, 5073],
      ["farm_10", 600, 2270],
      ["luta_perdida", 1402, 2190],
    ]);
  });

  it("a tarefa vem da regra que mais pesou (as mortes somam 13.261 de ouro)", () => {
    expect(r.resumo.tarefa.regra).toBe("morte");
    expect(r.resumo.tarefa.texto).toContain("13.261");
  });

  it("até 3 acertos: o que tem ouro primeiro, depois o mais forte", () => {
    expect(r.resumo.acertos.map((c) => c.id)).toEqual(["farm_ritmo", "mediana:hero_damage_per_min", "nota"]);
  });

  it("todas as constatações ficam guardadas, inclusive as que não entraram no resumo", () => {
    const ids = r.constatacoes.map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(["rota_10", "lh_10", "item:blink", "item:ultimate_scepter", "morte:0"]));
  });

  it("passa na validação e o texto não tem travessão, emoji nem número quebrado", () => {
    expect(relatorioSchema.safeParse(r).success).toBe(true);
    const textos = [...r.constatacoes.map((c) => c.texto), r.resumo.tarefa.texto];
    for (const t of textos) {
      expect(t).not.toMatch(/[—–]/);
      expect(t).not.toMatch(EMOJI);
      expect(t).not.toMatch(/undefined|NaN|null|Infinity/);
    }
  });

  it("a mesma partida dá o mesmo relatório", () => {
    expect(montarRelatorio(M1, 0, { fonte: "ranked" }, { metaItens: META_MEIO, medianas: null })).toEqual(r);
  });

  it("na partida ganha do Tinker, a rota e o farm aparecem como acerto e a tarefa vem do farm", () => {
    const v = montarRelatorio(M2, 5, { fonte: "liga" }, { metaItens: null, medianas: null });
    expect(v.partida).toMatchObject({ fonte: "liga", vitoria: true, posicao: 1 });
    expect(v.resumo.erros.map((c) => c.id)).toEqual(["farm_10", "morte:1"]);
    expect(v.resumo.acertos.map((c) => c.id)).toEqual(["rota_10", "farm_ritmo", "mediana:hero_damage_per_min"]);
    expect(v.resumo.tarefa.regra).toBe("farm_10");
  });
});

describe("resumir", () => {
  const acerto: Constatacao = {
    id: "nota", regra: "nota", grupo: "nota", tipo: "acerto", segundo: null, ouro: null, tempo: null, intensidade: 0.5, medida: { nota: 0.8 }, texto: "x",
  };

  it("sem erro, a tarefa é manter o que funcionou", () => {
    expect(resumir([acerto]).tarefa.regra).toBe("manter");
    expect(resumir([acerto]).erros).toEqual([]);
  });
});

describe("nomes dos itens no dialeto do cliente em português", () => {
  it("vem do texto oficial da Valve que as dicas de mouse já usam", () => {
    expect(nomeDoItem("blink")).toBe("Adaga de Translocação");
    expect(nomeDoItem("ultimate_scepter")).toBe("Cetro de Aghanim");
    expect(nomeDoItem("nao_existe")).toBeNull();
  });

  it("o catálogo cobre cada item das dicas em português", () => {
    const pasta = new URL("../../../../public/dicas/pt/item/", import.meta.url);
    for (const arquivo of readdirSync(pasta)) {
      const chave = arquivo.replace(/\.json$/, "");
      const nome = (JSON.parse(readFileSync(new URL(arquivo, pasta), "utf8")) as { nome: string }).nome;
      expect(nomeDoItem(chave), chave).toBe(nome);
    }
  });
});
