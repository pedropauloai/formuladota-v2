import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTimeline, sourceFromMatch } from "@/lib/dota/timeline/build";
import { amostraInterativa, lerLance } from "./painel-replay";
import liga from "./__fixtures__/liga-8876899542.json";

const partida = JSON.parse(readFileSync(new URL("../../dota/__fixtures__/opendota-9112676726-analisada.json", import.meta.url), "utf8"));
const dados = buildTimeline(sourceFromMatch(partida, new Map()))!;
// Recorte do placar público da Liga, sem identidades. Séries de ouro e somente os abates do Nyx como vítima.
const comunidade = buildTimeline(sourceFromMatch(liga, new Map()))!;

describe("painel do relatório", () => {
  it("acompanha Nyx de suporte 4 na Liga e só exibe o que o placar mediu", () => {
    const amostra = amostraInterativa(comunidade, null, null)!;
    expect(amostra).toEqual({
      foco: 8, inicio: 453,
      momentos: [{ key: "morte", time: 473, start: 453 }, { key: "farm", time: 600, start: 580 }],
    });
    expect(lerLance(comunidade, 8, amostra.momentos[0]!)).toMatchObject({
      tipo: "morte", fora: null, autor: { heroName: "Naga Siren" }, assistentes: [],
    });
    expect(lerLance(comunidade, 8, amostra.momentos[1]!)).toEqual({ tipo: "farm", ouro: 2220, meta: 2500, depois: 3320 });
    for (const t of [453, 466, 473, 580, 600]) expect(amostraInterativa(comunidade, t, 8)?.inicio).toBe(t);
  });

  it("abre o replay comum quando o foco, a função, o abate ou o ouro divergem do recorte", () => {
    expect(amostraInterativa(comunidade, 453, 7)).toBeNull();
    expect(amostraInterativa(comunidade, 510, 8)).toBeNull();
    const alterada = structuredClone(comunidade);
    alterada.players[8]!.position = 5;
    expect(amostraInterativa(alterada, null, null)).toBeNull();
    const outroAbate = structuredClone(comunidade);
    outroAbate.deaths.find(d => d.t === 473)!.killer = 2;
    expect(amostraInterativa(outroAbate, null, null)).toBeNull();
    const outroOuro = structuredClone(comunidade);
    outroOuro.series.gold![8]![10] = 0;
    expect(amostraInterativa(outroOuro, null, null)).toBeNull();
  });

  it("diferencia a emboscada editorial da primeira morte e do pior erro agregado", () => {
    const amostra = amostraInterativa(dados, null, null)!;
    expect(amostra.inicio).toBe(481);
    expect(amostra.momentos).toEqual([
      { key: "morte", start: 481, time: 501 },
      { key: "farm", start: 580, time: 600 },
    ]);
    const morte = lerLance(dados, 0, amostra.momentos[0]!);
    expect(morte).toMatchObject({ tipo: "morte", fora: 24, autor: { heroId: 77 }, assistentes: [{ heroId: 27 }] });
    expect(lerLance(dados, 0, amostra.momentos[1]!)).toMatchObject({ tipo: "farm", ouro: 2730, meta: 5000, depois: 5358 });
  });

  it("mantém o destino de quem clicou no farm da amostra", () => {
    expect(amostraInterativa(dados, 580, 0)?.inicio).toBe(580);
    expect(amostraInterativa(dados, 600, 0)?.inicio).toBe(600);
  });

  it("não troca um replay comum pela amostra se o id, o herói, o tempo ou o evento não conferirem", () => {
    expect(amostraInterativa({ ...dados, matchId: "999999" }, null, null)).toBeNull();
    expect(amostraInterativa(dados, 580, 2)).toBeNull();
    expect(amostraInterativa(dados, 36, 0)).toBeNull();
    expect(amostraInterativa({ ...dados, deaths: [] }, null, null)).toBeNull();
    expect(amostraInterativa({ ...dados, players: dados.players.slice(1) }, null, null)).toBeNull();
  });

  it("não inventa os dados de outra partida ou confunde patrimônio com ouro", () => {
    const farm = { key: "farm", start: 580, time: 600 } as const;
    expect(lerLance(dados, 1, farm)).toMatchObject({ tipo: "farm", ouro: 2095, meta: 2500 });
    expect(lerLance({ ...dados, durationSec: 1199 }, 1, farm)).toMatchObject({ depois: null });
    expect(lerLance({ ...dados, series: { networth: dados.series.networth } }, 0, farm)).toBeNull();
    expect(lerLance(dados, 1, { key: "morte", start: 481, time: 501 })).toBeNull();
  });

  it("não atribui assistências ambíguas nem preenche tempo que o replay não mediu", () => {
    const morte = dados.deaths.find(d => d.t === 501)!;
    const deaths = [{ ...morte, timeDead: null, killer: null }, { ...morte, victim: 1 }];
    expect(lerLance({ ...dados, deaths }, 0, { key: "morte", start: 481, time: 501 }))
      .toMatchObject({ tipo: "morte", fora: null, autor: null, assistentes: [] });
  });
});
