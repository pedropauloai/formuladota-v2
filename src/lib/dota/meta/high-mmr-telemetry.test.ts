import { describe, expect, it, vi } from "vitest";
import { OpenDotaError } from "../opendota-fetch";
import { scanLive } from "./high-mmr";
import { countDiscovery, settleDetails } from "./high-mmr-telemetry";

vi.mock("@/lib/env", () => ({ serverEnv: {} }));

const p = {id:"1", mmr:7500, seen:100};
const q = {...p, id:"2"};
const seconds = 2000;

describe("diagnóstico de detalhes do Meta 7k+", () => {
  it("distingue fila vazia de falha geral mesmo com feed saudável e preserva a retentativa", async () => {
    const lookup = vi.fn(async () => { throw new OpenDotaError("erro", 503); });
    const queue = new Map([[p.id, p], [q.id, q]]);
    expect((await settleDetails(queue, [], seconds, lookup)).diagnostics.falhas).toBe(0);
    expect(lookup).not.toHaveBeenCalled();
    const { complete, diagnostics } = await settleDetails(queue, [p], seconds, lookup);
    expect(complete).toEqual([]);
    expect(diagnostics).toEqual({consultadas:1, confirmadas:0, nao_prontas:0, sem_resultado_valido:0, falhas:1});
    expect([...queue.values()]).toEqual([q, {...p, attempted:seconds}]);
  });

  it("separa indexação pendente, resposta sem dados válidos e partida confirmada", async () => {
    const r = {...p,id:"3"};
    const queue = new Map([[p.id,p],[q.id,q],[r.id,r]]);
    const complete = { id:r.id, mmr:r.mmr, start:150, picks:[] };
    const output = await settleDetails(queue,[p,q,r],seconds,async row => {
      if (row.id===p.id) throw new OpenDotaError("ainda não indexada",404);
      return row.id===q.id ? null : complete;
    });
    expect(output.complete).toEqual([complete]);
    expect(output.diagnostics).toEqual({consultadas:3,confirmadas:1,nao_prontas:1,sem_resultado_valido:1,falhas:0});
    expect([...queue.keys()]).toEqual([p.id,q.id]);
  });
});

describe("diagnóstico da descoberta do Meta 7k+", () => {
  const ranked = {match_id: 1, lobby_type: 7, game_mode: 22, average_mmr: 7500, league_id: 0, is_watch_eligible: true, is_player_draft: false};

  it("separa motivos exclusivos e mantém as mesmas regras do feed", () => {
    const { candidates, rejeitadas } = scanLive([
      ranked, {...ranked, match_id:"1"},
      {...ranked, lobby_type:12, game_mode:19, average_mmr:100},
      {...ranked, average_mmr:null}, {...ranked, average_mmr:8501},
      {...ranked, league_id:123}, null,
    ], seconds);
    expect(candidates).toEqual([{id:"1", mmr:7500, seen:seconds}, {id:"1", mmr:7500, seen:seconds}]);
    expect(rejeitadas).toEqual({modo_ou_lobby:1, mmr_ausente_ou_fora:2, outros_requisitos:2});
    expect(() => scanLive({ error: "sem feed" }, seconds)).toThrow("formato inesperado");
  });

  it("separa candidato novo de repetições e prioriza arquivo sobre fila", () => {
    const r = {...p, id:"3"};
    const output = countDiscovery([p,q,r,p,r],new Set([p.id,q.id]),new Set([q.id]));
    expect(output).toEqual({elegiveis_unicos:3, ja_arquivados:1, ja_na_fila:1, novos_candidatos:1});
    expect(countDiscovery([p,p],new Set([p.id]),new Set()).novos_candidatos).toBe(0);
    expect(countDiscovery([],new Set([p.id]),new Set())).toEqual({
      elegiveis_unicos:0, ja_arquivados:0, ja_na_fila:0, novos_candidatos:0,
    });
  });
});
