// A partida de um lobby do site no formato da resposta da OpenDota, para o resumo e o relatório lerem igual à ranked:
// o objeto de cada jogador (match_players.raw_opendota, que traz duração, resultado e patch) e o nível-partida de
// match_details (lutas, objetivos e draft). Regra pura.

type Raw = Record<string, unknown>;

export interface LinhaDaLiga {
  user_id: string | null;
  player_slot: number;
  raw_opendota: unknown;
}

export interface DetalhesDaLiga {
  teamfights?: unknown;
  objectives?: unknown;
  picks_bans?: unknown;
}

const isRaw = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);

/** null quando falta o objeto da OpenDota de algum jogador (partida ainda não enriquecida). */
export function partidaDaLiga(dotaMatchId: number, linhas: LinhaDaLiga[], detalhes: DetalhesDaLiga | null): Raw | null {
  const players = linhas.map((l) => l.raw_opendota).filter(isRaw);
  if (players.length < 2 || players.length !== linhas.length) return null;
  const primeiro = players[0] ?? {};
  return {
    match_id: dotaMatchId,
    duration: primeiro.duration,
    radiant_win: primeiro.radiant_win,
    start_time: primeiro.start_time,
    patch: primeiro.patch,
    lobby_type: primeiro.lobby_type,
    players,
    teamfights: detalhes?.teamfights ?? null,
    objectives: detalhes?.objectives ?? null,
    picks_bans: detalhes?.picks_bans ?? null,
  };
}
