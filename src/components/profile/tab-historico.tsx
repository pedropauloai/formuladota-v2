// Aba Histórico do perfil: as partidas de lobby do FORMULADOTA (match_players, leitura pública) e as partidas
// com a galera (registradas na fila ou reconhecidas no grupo), numa lista só, pela data. Cada linha abre o
// placar do site. Funciona para qualquer pessoa (perfil próprio e público).

import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { gameModeName } from "@/lib/dota/game-mode";
import { partyMatchHref } from "@/lib/dota/match-href";
import { getProfilePartyHistory } from "@/lib/loja/fila/profile-history-server";
import { mergeHistory, type PartyHistoryRow } from "@/lib/loja/fila/profile-history";
import { textLink } from "@/components/v2";
import { EmptyState } from "@/components/ui/empty-state";
import { HistoryRow, type HistoryItem } from "./history-row";

const LIMIT = 25;

interface MatchRow {
  match_id: string;
  hero_id: number;
  hero_name: string | null;
  kills: number;
  deaths: number;
  assists: number;
  gold_per_min: number;
  last_hits: number;
  denies: number;
  net_worth: number;
  is_winner: boolean;
  mmr_change: number | null;
  enriched_at: string | null;
  items: { inventory?: (number | null)[]; neutral?: number | null } | null;
}

/** As partidas de lobby, já com o endereço do placar (dota_match_id) e o modo de jogo. */
async function lobbyItems(userId: string): Promise<HistoryItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("match_players")
    .select("match_id, hero_id, hero_name, kills, deaths, assists, gold_per_min, last_hits, denies, net_worth, is_winner, mmr_change, enriched_at, items")
    .eq("user_id", userId)
    .order("enriched_at", { ascending: false })
    .limit(LIMIT);
  const rows = (data ?? []) as unknown as MatchRow[];
  if (rows.length === 0) return [];

  // URL canônica do placar = dota_match_id. match_details é pública.
  const mdTable = supabase.from("match_details" as never) as unknown as {
    select: (q: string) => {
      in: (c: string, v: string[]) => PromiseLike<{ data: { match_id: string; dota_match_id: string | null; game_mode: number | null }[] | null }>;
    };
  };
  const { data: mds } = await mdTable.select("match_id, dota_match_id, game_mode").in("match_id", [...new Set(rows.map((m) => m.match_id))]);
  const details = new Map((mds ?? []).map((d) => [d.match_id, d]));

  return rows.map((m, i) => ({
    key: `lobby-${m.match_id}-${i}`,
    href: `/partida/historico/${details.get(m.match_id)?.dota_match_id ?? m.match_id}`,
    at: m.enriched_at ? new Date(m.enriched_at) : new Date(0),
    heroId: m.hero_id,
    heroLabel: m.hero_name,
    won: m.is_winner,
    mode: gameModeName(details.get(m.match_id)?.game_mode ?? undefined),
    mmr: m.mmr_change,
    stats: { kills: m.kills, deaths: m.deaths, assists: m.assists, lastHits: m.last_hits, denies: m.denies, goldPerMin: m.gold_per_min, netWorth: m.net_worth },
    items: (m.items?.inventory ?? []).map((x) => x ?? 0),
    neutral: m.items?.neutral ?? 0,
  }));
}

function partyItem(row: PartyHistoryRow, mode: string, otherAccount: string): HistoryItem {
  const s = row.stats;
  return {
    key: `galera-${row.matchId}`,
    href: partyMatchHref(row.matchId),
    at: row.at,
    heroId: s?.heroId ?? null,
    heroLabel: s ? null : otherAccount,
    won: row.won,
    mode,
    mmr: null,
    stats: s,
    items: s?.items ?? [],
    neutral: s?.neutral ?? 0,
  };
}

async function partyItems(userId: string, mode: string, otherAccount: string): Promise<HistoryItem[]> {
  try {
    return (await getProfilePartyHistory(userId, LIMIT)).map((row) => partyItem(row, mode, otherAccount));
  } catch (err) {
    // Sem o banco, o histórico mostra só o lobby em vez de derrubar o perfil.
    console.error("[perfil] partidas com a galera:", err instanceof Error ? err.message : err);
    return [];
  }
}

export async function TabHistorico({ userId, isOwn = false }: { userId: string; isOwn?: boolean }) {
  const t = await getTranslations("perfil");
  const [lobby, party] = await Promise.all([lobbyItems(userId), partyItems(userId, t("matchParty"), t("matchOtherAccount"))]);
  const items = mergeHistory(lobby, party, LIMIT);

  const labels = { win: t("matchWin"), loss: t("matchLoss"), noResult: t("matchNoResult"), kda: (kda: string) => t("matchKda", { kda }) };
  return (
    <div className="space-y-4 pt-6">
      {isOwn && (
        <p>
          <Link href="/minhas-partidas" className={textLink}>
            {t("historicoMinhasPartidas")}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </p>
      )}
      {items.length === 0 ? (
        <EmptyState title={t("historicoEmptyTitle")} description={t("historicoEmptyDesc")} />
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <HistoryRow key={item.key} item={item} labels={labels} />
          ))}
        </ul>
      )}
    </div>
  );
}
