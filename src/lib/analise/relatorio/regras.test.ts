import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { montarFicha, type Ficha } from "./ficha";
import { regraFarm, regraGpm, regraRota } from "./regras-ouro";
import { regraMortes, regraRecompra } from "./regras-mortes";
import { regraLutas, regraVisao } from "./regras-time";
import { regraItens, regraMediana, regraNota } from "./regras-referencia";
import type { Constatacao, MetaItem } from "./tipos";

type Raw = Record<string, unknown>;
// Respostas reais da OpenDota (01/12/2026): duas ranked do PPA na conta da live, analisadas, e a primeira antes da análise.
const fixture = (nome: string): Raw =>
  JSON.parse(readFileSync(new URL(`../../dota/__fixtures__/${nome}`, import.meta.url), "utf8")) as Raw;
const M1 = fixture("opendota-9112676726-analisada.json");
const M2 = fixture("opendota-9112644603-analisada.json");
const M1_SEM = fixture("opendota-9112676726-sem-analise.json");

// Índices pela ordem do slot. M1: 0 Tinker (PPA, posição 3), 1 Ring Master, 4 Nyx Assassin, 7 Lycan, 9 Jakiro.
// M2: 0 Queen of Pain, 1 Lone Druid, 2 Tidehunter, 3 Pugna, 5 Tinker (PPA, posição 1), 6 Lich, 9 Winter Wyvern.
const ficha = (m: Raw, i: number): Ficha => montarFicha(m, i, { fonte: "ranked" });
const so = (lista: Constatacao[], id: string) => lista.find((c) => c.id === id);

describe("metas da Fórmula (farm aos 10 e de 10 a 20)", () => {
  it("core abaixo de 5.000 aos 10 é erro com o que faltou; o ritmo de 10 a 20 acima de 5.000 é acerto", () => {
    const r = regraFarm(ficha(M1, 0));
    expect(so(r, "farm_10")).toMatchObject({ tipo: "erro", segundo: 600, ouro: 2270, medida: { ouro: 2730, meta: 5000 } });
    expect(so(r, "farm_ritmo")).toMatchObject({ tipo: "acerto", segundo: 1200, ouro: 358, medida: { ganho: 5358, meta: 5000 } });
    expect(so(r, "farm_10")?.texto).toContain("2.730");
    expect(so(r, "farm_10")?.texto).toContain("5.000");
  });

  it("o ritmo de 10 a 20 abaixo da meta é erro com o que a distância cresceu", () => {
    expect(so(regraFarm(ficha(M2, 1)), "farm_ritmo")).toMatchObject({ tipo: "erro", ouro: 2167, medida: { ganho: 2833 } });
  });

  it("bateu a meta aos 10: acerto com o que passou", () => {
    expect(so(regraFarm(ficha(M1, 2)), "farm_10")).toMatchObject({ tipo: "acerto", ouro: 156 });
  });

  it("suporte tem a metade da meta", () => {
    const r = regraFarm(ficha(M1, 9));
    expect(so(r, "farm_10")).toMatchObject({ tipo: "erro", ouro: 714, medida: { meta: 2500 } });
    expect(so(r, "farm_ritmo")).toMatchObject({ tipo: "erro", ouro: 237 });
  });

  it("sem a análise do replay não há ouro por minuto: a regra fica de fora", () => {
    expect(regraFarm(ficha(M1_SEM, 0))).toEqual([]);
  });
});

describe("ouro por minuto da partida (só sem a análise do replay)", () => {
  it("GPM acima de 500 para core é acerto com o que passou na partida inteira", () => {
    expect(regraGpm(ficha(M1_SEM, 0))).toEqual([expect.objectContaining({ id: "farm_gpm", tipo: "acerto", ouro: 9555, medida: expect.objectContaining({ gpm: 677, meta: 500 }) })]);
  });

  it("com a análise do replay quem fala é a meta dos 10 e dos 20", () => {
    expect(regraGpm(ficha(M1, 0))).toEqual([]);
  });
});

describe("rota aos 10 minutos (core)", () => {
  it("perdeu a rota para o Lycan em patrimônio e em last hits", () => {
    const r = regraRota(ficha(M1, 0));
    expect(so(r, "rota_10")).toMatchObject({ tipo: "erro", segundo: 600, ouro: 1081, medida: { adversario: 77, meu: 3014, dele: 4095 } });
    expect(so(r, "lh_10")).toMatchObject({ tipo: "erro", ouro: 920, medida: { meu: 35, dele: 58 } });
    expect(so(r, "rota_10")?.texto).toContain("Lycan");
  });

  it("ganhou a rota do Tidehunter", () => {
    const r = regraRota(ficha(M2, 5));
    expect(so(r, "rota_10")).toMatchObject({ tipo: "acerto", ouro: 1262 });
    expect(so(r, "lh_10")).toMatchObject({ tipo: "acerto", ouro: 640 });
  });

  it("suporte não entra na comparação de rota", () => {
    expect(regraRota(ficha(M1, 9))).toEqual([]);
  });
});

describe("mortes sem luta por perto", () => {
  it("agrupa por janela de 10 minutos com o custo de cada uma", () => {
    const r = regraMortes(ficha(M1, 0));
    expect(r.filter((c) => c.tipo === "erro").map((c) => [c.id, c.segundo, c.ouro, c.medida.mortes])).toEqual([
      ["morte:0", 501, 541, 1],
      ["morte:1", 951, 2106, 2],
      ["morte:2", 1215, 2599, 2],
      ["morte:3", 2045, 2942, 1],
      ["morte:4", 2817, 5073, 1],
    ]);
    const meio = so(r, "morte:1");
    expect(meio?.texto).toContain("2 vezes entre 10 e 20 min");
    expect(meio?.texto).toContain("15:51");
    expect(meio?.texto).toContain("19:08");
    expect(meio?.texto).toContain("2.106");
    // Morreu aos 5:21 (dentro de luta) e aos 8:21: sem o acerto da rota sem morte.
    expect(so(r, "rota_sem_morte")).toBeUndefined();
  });

  it("nenhuma morte nos 10 primeiros minutos é acerto", () => {
    const r = regraMortes(ficha(M2, 5));
    expect(so(r, "rota_sem_morte")).toMatchObject({ tipo: "acerto", segundo: 600 });
    expect(so(r, "morte:1")).toMatchObject({ tipo: "erro", segundo: 688, ouro: 927 });
  });

  it("o suporte que morre 5 vezes na rota", () => {
    expect(so(regraMortes(ficha(M1, 9)), "morte:0")).toMatchObject({ ouro: 256 + 261 + 290 + 398 + 399, medida: { mortes: 5 } });
  });
});

describe("recompra", () => {
  it("recomprou e morreu de novo em menos de 60 s: erro com o preço da recompra e a morte", () => {
    const r = regraRecompra(ficha(M1, 4));
    expect(r.map((c) => [c.id, c.tipo, c.ouro])).toEqual([
      ["recompra:2696", "erro", 1001 + 1875],
      ["recompra:3180", "erro", 1020 + 987],
    ]);
    expect(regraRecompra(ficha(M2, 9))).toEqual([expect.objectContaining({ id: "recompra:2998", tipo: "erro", ouro: 1178 + 1564, medida: expect.objectContaining({ preco: 1178, morteDepois: 14 }) })]);
  });

  it("recomprou e o time fez objetivo logo depois: acerto", () => {
    expect(regraRecompra(ficha(M1, 9))).toEqual([expect.objectContaining({ id: "recompra:3194", tipo: "acerto" })]);
    expect(regraRecompra(ficha(M1, 1))).toEqual([expect.objectContaining({ id: "recompra:3039", tipo: "acerto" })]);
  });

  it("recompra sem morte em seguida e sem objetivo não vira constatação", () => {
    expect(regraRecompra(ficha(M1, 0))).toEqual([]);
  });
});

describe("lutas", () => {
  it("o time perdeu luta grande sem ele, vivo: erro com o ouro da luta", () => {
    expect(so(regraLutas(ficha(M1, 0)), "luta_perdida")).toMatchObject({ tipo: "erro", segundo: 1402, ouro: 2190, medida: { lutas: 1 } });
    expect(so(regraLutas(ficha(M2, 3)), "luta_perdida")).toMatchObject({ segundo: 858, ouro: 1191 });
    expect(so(regraLutas(ficha(M2, 6)), "luta_perdida")).toMatchObject({ segundo: 1835, ouro: 188 });
  });

  it("quem estava morto quando a luta começou não é cobrado por ela", () => {
    // Queen of Pain morreu aos 45:44 e só voltou aos 47:49: as duas lutas que o time perdeu sem ela foram nesse tempo.
    expect(so(regraLutas(ficha(M2, 0)), "luta_perdida")).toBeUndefined();
  });

  it("presença em 70% das lutas ou mais é acerto", () => {
    expect(so(regraLutas(ficha(M2, 5)), "luta_presenca")).toMatchObject({ tipo: "acerto", medida: { presenca: 0.93 } });
    expect(so(regraLutas(ficha(M1, 0)), "luta_presenca")).toBeUndefined();
  });
});

describe("visão do suporte", () => {
  it("menos de 0,3 Ward e Sentry por minuto é erro", () => {
    const [c] = regraVisao(ficha(M2, 3));
    expect(c).toMatchObject({ id: "visao", tipo: "erro", ouro: null, medida: { wards: 4, sentries: 7 } });
    expect(c?.texto).toContain("4 Wards");
    expect(c?.texto).toContain("7 Sentries");
  });

  it("0,5 por minuto ou mais é acerto", () => {
    expect(regraVisao(ficha(M1, 9))).toEqual([expect.objectContaining({ id: "visao", tipo: "acerto", medida: expect.objectContaining({ wards: 14, sentries: 27 }) })]);
  });

  it("core não é cobrado de visão", () => {
    expect(regraVisao(ficha(M1, 0))).toEqual([]);
  });
});

// Itens núcleo do Tinker no meio, faixa Divino e Imortal (fixture real da STRATZ, semana de 23/11/2026).
const META_TINKER_MEIO: MetaItem[] = [
  { chave: "kaya", minuto: 7, parte: 0.91 },
  { chave: "blink", minuto: 11, parte: 0.99 },
  { chave: "aether_lens", minuto: 19, parte: 0.6 },
  { chave: "ultimate_scepter", minuto: 21, parte: 0.88 },
];

describe("item atrasado contra a mediana da faixa", () => {
  it("Adaga e Cetro de Aghanim saíram de 5 a 7 minutos depois; a Kaya 28 minutos depois é outra build, não atraso", () => {
    const r = regraItens(ficha(M1, 0), META_TINKER_MEIO);
    expect(r.map((c) => [c.id, c.tipo, c.medida.atraso])).toEqual([
      ["item:blink", "erro", 6.2],
      ["item:ultimate_scepter", "erro", 5],
    ]);
    expect(so(r, "item:blink")?.texto).toContain("Adaga de Translocação");
    expect(so(r, "item:blink")).toMatchObject({ ouro: null, tempo: 374 });
  });

  it("3 minutos ou mais antes da mediana é acerto", () => {
    const r = regraItens(ficha(M2, 5), [{ chave: "blink", minuto: 18, parte: 0.9 }]);
    expect(r).toEqual([expect.objectContaining({ id: "item:blink", tipo: "acerto", medida: expect.objectContaining({ atraso: -3.8 }) })]);
  });

  it("sem build da faixa, a regra fica de fora", () => {
    expect(regraItens(ficha(M1, 0), null)).toEqual([]);
  });
});

describe("mediana do herói (percentil da OpenDota)", () => {
  it("o melhor número da função acima do percentil 75 é acerto", () => {
    const r = regraMediana(ficha(M1, 0), null);
    expect(r).toEqual([expect.objectContaining({ id: "mediana:hero_damage_per_min", tipo: "acerto", medida: expect.objectContaining({ percentil: 0.91 }) })]);
  });

  it("o pior número da função até o percentil 25 é erro", () => {
    const r = regraMediana(ficha(M1, 4), null);
    expect(so(r, "mediana:hero_damage_per_min")).toMatchObject({ tipo: "erro", ouro: null, medida: { percentil: 0.13 } });
  });

  it("no ouro por minuto, o erro custa a distância para a mediana vezes a duração", () => {
    const m = structuredClone(M1) as { players: Record<string, unknown>[] };
    const tinker = m.players.find((p) => p.player_slot === 0) as { benchmarks: Record<string, { raw: number; pct: number }> };
    tinker.benchmarks.gold_per_min = { raw: 677, pct: 0.2 };
    const r = regraMediana(montarFicha(m, 0, { fonte: "ranked" }), { gold_per_min: 700 });
    expect(so(r, "mediana:gold_per_min")).toMatchObject({ tipo: "erro", ouro: Math.round(23 * (3239 / 60)), medida: { mediana: 700 } });
  });
});

describe("nota de desempenho (motor de MMR)", () => {
  it("nota 0,65 ou mais é acerto", () => {
    expect(regraNota(ficha(M2, 5))).toEqual([expect.objectContaining({ id: "nota", tipo: "acerto" })]);
  });

  it("entre 0,35 e 0,65 não vira constatação; 0,35 ou menos é erro", () => {
    const nyx = ficha(M1, 4);
    expect(regraNota(nyx)).toEqual([]);
    expect(regraNota({ ...nyx, nota: 0.3 })).toEqual([expect.objectContaining({ id: "nota", tipo: "erro", ouro: null })]);
  });
});
