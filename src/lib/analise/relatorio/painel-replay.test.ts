import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTimeline, sourceFromMatch } from "@/lib/dota/timeline/build";
import { amostraInterativa, lerLance } from "./painel-replay";

const partida = JSON.parse(readFileSync(new URL("../../dota/__fixtures__/opendota-9112676726-analisada.json", import.meta.url), "utf8"));
const dados = buildTimeline(sourceFromMatch(partida, new Map()))!;

describe("painel do relatório", () => {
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
