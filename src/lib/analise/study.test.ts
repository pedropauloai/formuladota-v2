// Testes do Study (vitest, sem rede nem banco). As fixtures copiam a forma
// real da OpenDota sondada ao vivo em 05/12/2026: a partida ranqueada
// 9121970176 (lobby 7, modo 22, patch 61, rank_tier 80, SEM version —
// ainda não analisada) e a piloto 9117037027 (version 22, analisada).

import { describe, expect, it } from "vitest";
import {
  RANK_IMORTAL,
  escolherStudy,
  instanteDoErro,
  linkDoErro,
  validarCandidatoDetalhe,
  validarCandidatoFeed,
  type ErroRef,
  type StudyCandidato,
} from "./study";

function candidato(sobre: Partial<StudyCandidato> = {}): StudyCandidato {
  return {
    dotaMatchId: 9121970176,
    heroId: 7,
    position: 1,
    funcao: "core",
    patch: 61,
    nivel: "completo",
    fonte: "opendota_public",
    venceu: true,
    gpm: 713,
    duracaoS: 1307,
    heroiIndex: 0,
    curadoEm: "2026-12-05T18:00:00.000Z",
    ...sobre,
  };
}

function erro(sobre: Partial<ErroRef> = {}): ErroRef {
  return { id: "morte:1", segundo: 872, ouro: 500, intensidade: 0.8, ...sobre };
}

/** 10 jogadores na ordem dos slots, como jogadoresOrdenados() devolve. */
function detalhe(sobreJogador: Record<string, unknown> = {}, sobrePartida: Record<string, unknown> = {}): Record<string, unknown> {
  const herois = [7, 30, 41, 121, 6, 40, 21, 86, 65, 54];
  const slots = [0, 1, 2, 3, 4, 128, 129, 130, 131, 132];
  const players = herois.map((heroId, i) => ({
    player_slot: slots[i],
    hero_id: heroId,
    account_id: 100000000 + i,
    rank_tier: 80,
    position_est: i === 0 ? 1 : i + 1 > 5 ? i - 4 : i + 1,
    win: i < 5 ? 1 : 0,
    gold_per_min: 700 + i * 10,
    net_worth: 15000 - i * 1000,
    ...(i === 0 ? sobreJogador : {}),
  }));
  return {
    match_id: 9121970176,
    version: 22,
    patch: 61,
    lobby_type: 7,
    game_mode: 22,
    radiant_win: true,
    start_time: 1796495173,
    duration: 1307,
    players,
    ...sobrePartida,
  };
}

describe("escolherStudy", () => {
  it("só aceita o mesmo herói na mesma posição", () => {
    expect(escolherStudy([candidato()], 7, 1)).not.toBeNull();
    expect(escolherStudy([candidato()], 7, 2)).toBeNull();
    expect(escolherStudy([candidato()], 8, 1)).toBeNull();
    expect(escolherStudy([], 7, 1)).toBeNull();
  });

  it("prefere o completo ao básico, mesmo com GPM menor", () => {
    const basico = candidato({ dotaMatchId: 1, nivel: "basico", gpm: 900 });
    const completo = candidato({ dotaMatchId: 2, nivel: "completo", gpm: 600 });
    expect(escolherStudy([basico, completo], 7, 1)?.dotaMatchId).toBe(2);
  });

  it("prefere vitória, depois GPM maior, depois o mais recente", () => {
    const derrota = candidato({ dotaMatchId: 1, venceu: false, gpm: 900 });
    const vitoriaFraca = candidato({ dotaMatchId: 2, venceu: true, gpm: 600 });
    expect(escolherStudy([derrota, vitoriaFraca], 7, 1)?.dotaMatchId).toBe(2);
    const vitoriaForte = candidato({ dotaMatchId: 3, venceu: true, gpm: 800, curadoEm: "2026-12-05T19:00:00.000Z" });
    expect(escolherStudy([vitoriaFraca, vitoriaForte], 7, 1)?.dotaMatchId).toBe(3);
  });

  it("prefere o patch da partida do erro", () => {
    const velho = candidato({ dotaMatchId: 1, patch: 60 });
    const atual = candidato({ dotaMatchId: 2, patch: 61 });
    expect(escolherStudy([velho, atual], 7, 1, { patchAtual: 61 })?.dotaMatchId).toBe(2);
    expect(escolherStudy([velho, atual], 7, 1, { patchAtual: null })?.dotaMatchId).toBe(1);
  });

  it("pro fica de fora por padrão e só entra com incluirPro", () => {
    const pro = candidato({ fonte: "pro" });
    expect(escolherStudy([pro], 7, 1)).toBeNull();
    expect(escolherStudy([pro], 7, 1, { incluirPro: true })?.fonte).toBe("pro");
  });
});

describe("instanteDoErro e linkDoErro", () => {
  it("abre 20 s antes do erro, com piso 0", () => {
    expect(instanteDoErro(erro({ segundo: 872 }), [])).toBe(852);
    expect(instanteDoErro(erro({ segundo: 10 }), [])).toBe(0);
  });

  it("erro sem segundo usa o erro mais caro do resumo", () => {
    const resumo = [erro({ id: "morte:1", segundo: 872, ouro: 500 }), erro({ id: "farm_10", segundo: 600, ouro: 300 })];
    expect(instanteDoErro(erro({ id: "mediana", segundo: null }), resumo)).toBe(852);
  });

  it("sem segundo em erro nenhum, abre no minuto 10 menos 20 s", () => {
    expect(instanteDoErro(erro({ segundo: null }), [erro({ segundo: null })])).toBe(580);
  });

  it("o link leva partida, instante, índice do herói, nível e fonte", () => {
    const link = linkDoErro(erro(), candidato({ heroiIndex: 0 }), [erro()]);
    expect(link).toEqual({ matchId: 9121970176, t: 852, heroiIndex: 0, nivel: "completo", fonte: "opendota_public" });
    expect(linkDoErro(erro(), null, [])).toBeNull();
  });
});

describe("validarCandidatoFeed", () => {
  // A partida 9121970176 terminou às 1796496480; "agora" é 2 h depois.
  const agoraMs = (1796495173 + 1307) * 1000 + 2 * 60 * 60_000;
  const linha = {
    match_id: 9121970176,
    start_time: 1796495173,
    duration: 1307,
    lobby_type: 7,
    game_mode: 22,
    radiant_team: [7, 30, 41, 121, 6],
    dire_team: [40, 21, 86, 65, 54],
  };

  it("passa a ranqueada com o herói e idade suficiente", () => {
    expect(validarCandidatoFeed(linha, 7, agoraMs)).toBe(true);
  });

  it("reprova outro modo, partida curta, jovem demais e herói ausente", () => {
    expect(validarCandidatoFeed({ ...linha, lobby_type: 12, game_mode: 19 }, 7, agoraMs)).toBe(false);
    expect(validarCandidatoFeed({ ...linha, duration: 600 }, 7, agoraMs)).toBe(false);
    expect(validarCandidatoFeed(linha, 7, (1796495173 + 1307) * 1000 + 10 * 60_000)).toBe(false);
    expect(validarCandidatoFeed(linha, 99, agoraMs)).toBe(false);
  });
});

describe("validarCandidatoDetalhe", () => {
  it("aprova a ranqueada Immortal analisada, com vitória e posição certa", () => {
    const r = validarCandidatoDetalhe(detalhe(), 7, 1);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.dados.heroiIndex).toBe(0);
      expect(r.dados.patch).toBe(61);
      expect(r.dados.gpm).toBe(700);
      expect(r.dados.funcao).toBe("core");
    }
  });

  it("reprova sem parse (o caso real da 9121970176, sem version)", () => {
    const semVersion = detalhe() as Record<string, unknown>;
    delete semVersion.version;
    expect(validarCandidatoDetalhe(semVersion, 7, 1)).toEqual({
      ok: false,
      motivo: "a OpenDota ainda não analisou o replay",
    });
  });

  it("com exigirParse=false, a falta de parse não reprova (o curador pede o parse)", () => {
    const semVersion = detalhe() as Record<string, unknown>;
    delete semVersion.version;
    const r = validarCandidatoDetalhe(semVersion, 7, 1, { exigirParse: false });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.dados.analisada).toBe(false);
  });

  it("reprova rank abaixo de Immortal e jogador anônimo", () => {
    expect(validarCandidatoDetalhe(detalhe({ rank_tier: 70 }), 7, 1).ok).toBe(false);
    expect(validarCandidatoDetalhe(detalhe({ rank_tier: null }), 7, 1)).toEqual({
      ok: false,
      motivo: "o jogador do herói não é Immortal",
    });
    expect(RANK_IMORTAL).toBe(80);
  });

  it("reprova posição diferente, derrota e modo errado", () => {
    expect(validarCandidatoDetalhe(detalhe(), 7, 2)).toEqual({
      ok: false,
      motivo: "o herói não foi jogado nessa posição",
    });
    expect(validarCandidatoDetalhe(detalhe({ win: 0 }), 7, 1)).toEqual({
      ok: false,
      motivo: "o jogador do herói perdeu a partida",
    });
    expect(validarCandidatoDetalhe(detalhe({}, { lobby_type: 0, game_mode: 23 }), 7, 1).ok).toBe(false);
  });
});
