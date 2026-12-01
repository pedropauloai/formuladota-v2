// Os eventos de cada jogador no tempo: mortes (com o preço da parada no box), abates, assistências, buybacks,
// runas, compras e itens neutros. Tudo sai dos registros por jogador do JSON do OpenDota.

import { getItemById, getItemByName, isBoots, itemImageByName } from "@/lib/queries/items";
import { numberOr, records, text, timeOf, timesOf, type Raw } from "./read";
import { goldRateBefore } from "./series";
import type { DeathStop, ItemMark, KillerKind, RuneKind, RuneMark } from "./types";

export interface EventPlayer {
  raw: Raw;
  /** O ouro ganho por minuto (gold_t), para o ritmo de farm antes de cada morte. */
  gold: number[];
}

// Custo mínimo para uma compra entrar na linha do tempo (o mesmo da aba Builds).
const IMPORTANT_COST = 1400;

// Códigos de runa do OpenDota (runes_log.key).
const RUNES: Record<string, RuneKind> = {
  "0": "doubleDamage",
  "1": "haste",
  "2": "illusion",
  "3": "invisibility",
  "4": "regeneration",
  "5": "bounty",
  "6": "arcane",
  "7": "water",
  "8": "wisdom",
  "9": "shield",
};

export function killerKind(unit: string): KillerKind {
  if (unit.startsWith("npc_dota_hero_")) return "hero";
  if (/_tower|_fort|_rax_|_healers/.test(unit)) return "tower";
  if (unit.startsWith("npc_dota_neutral_")) return "neutral";
  if (unit.startsWith("npc_dota_roshan")) return "roshan";
  if (/creep|siege|goodguys|badguys/.test(unit)) return "creep";
  return "other";
}

function priceOf(lost: number | null, fed: number | null, missed: number | null): number | null {
  return lost === null || fed === null || missed === null ? null : lost + fed + missed;
}

/** As mortes de um jogador pelo deaths_log, com o preço de cada uma. */
function deathsFromLog(victim: number, player: EventPlayer, units: Map<string, number>, durationSec: number): DeathStop[] {
  return (records(player.raw, "deaths_log") ?? []).flatMap((entry) => {
    const t = timeOf(entry);
    if (t === null) return [];
    const unit = text(entry.key) ?? "";
    // Sem tempo morto, a partida acabou antes de ele renascer.
    const timeDead = numberOr(entry.time_dead, Math.max(0, durationSec - t));
    const rate = goldRateBefore(player.gold, t);
    const missedFarm = rate === null || timeDead === null ? null : Math.round(rate * timeDead);
    const goldLost = numberOr(entry.gold_lost, null);
    const goldFed = numberOr(entry.gold_fed, null);
    return [{
      t, victim, killer: units.get(unit) ?? null, killerKind: killerKind(unit), timeDead,
      goldLost, goldFed, missedFarm, price: priceOf(goldLost, goldFed, missedFarm), pos: null,
    }];
  });
}

/** Sem deaths_log (versão antiga do OpenDota): as mortes saem dos abates de quem matou, sem preço. */
function deathsFromKills(players: EventPlayer[], units: Map<string, number>): DeathStop[] {
  return players.flatMap((player, killer) =>
    (records(player.raw, "kills_log") ?? []).flatMap((entry) => {
      const t = timeOf(entry);
      const victim = units.get(text(entry.key) ?? "");
      if (t === null || victim === undefined) return [];
      return [{
        t, victim, killer, killerKind: "hero" as const, timeDead: null,
        goldLost: null, goldFed: null, missedFarm: null, price: null, pos: null,
      }];
    }),
  );
}

export function deathStops(players: EventPlayer[], units: Map<string, number>, durationSec: number): { deaths: DeathStop[]; complete: boolean } {
  const complete = players.length > 0 && players.every((p) => records(p.raw, "deaths_log") !== null);
  const deaths = complete
    ? players.flatMap((p, i) => deathsFromLog(i, p, units, durationSec))
    : deathsFromKills(players, units);
  return { deaths: deaths.sort((a, b) => a.t - b.t || a.victim - b.victim), complete };
}

export function killTimes(players: EventPlayer[]): number[][] {
  return players.map((p) => timesOf(p.raw, "kills_log") ?? []);
}

export function assistTimes(players: EventPlayer[]): (number[] | null)[] {
  return players.map((p) => timesOf(p.raw, "assists_log"));
}

export function buybacks(players: EventPlayer[]): { t: number; player: number }[] {
  return players
    .flatMap((p, player) => (timesOf(p.raw, "buyback_log") ?? []).map((t) => ({ t, player })))
    .sort((a, b) => a.t - b.t);
}

export function runes(players: EventPlayer[]): RuneMark[] {
  return players
    .flatMap((p, player) =>
      (records(p.raw, "runes_log") ?? []).flatMap((entry) => {
        const t = timeOf(entry);
        if (t === null) return [];
        return [{ t, player, rune: RUNES[String(entry.key)] ?? ("other" as const) }];
      }),
    )
    .sort((a, b) => a.t - b.t);
}

const familyOf = (name: string): string => (isBoots(name) ? "boots" : name.replace(/_\d+$/, ""));

function itemMark(t: number, player: number, name: string): ItemMark {
  const item = getItemByName(name);
  return { t, player, item: name, family: familyOf(name), dname: item?.dname ?? name, img: itemImageByName(name), cost: item?.cost ?? 0, until: null };
}

/** As famílias dos itens com que o jogador terminou (inventário e mochila). */
function finalFamilies(raw: Raw): Set<string> {
  const slots = ["item_0", "item_1", "item_2", "item_3", "item_4", "item_5", "backpack_0", "backpack_1", "backpack_2"];
  return new Set(slots.flatMap((slot) => {
    const name = getItemById(numberOr(raw[slot], 0) ?? 0)?.name;
    return name ? [familyOf(name)] : [];
  }));
}

function importantBuys(raw: Raw, player: number): ItemMark[] {
  const seen = new Set<string>();
  return (records(raw, "purchase_log") ?? []).flatMap((entry) => {
    const t = timeOf(entry);
    const name = text(entry.key);
    // O fragmento vira melhoria do herói na hora: não ocupa espaço no inventário.
    if (t === null || !name || seen.has(name) || name === "aghanims_shard") return [];
    if (!isBoots(name) && (getItemByName(name)?.cost ?? 0) < IMPORTANT_COST) return [];
    seen.add(name);
    return [itemMark(t, player, name)];
  });
}

/**
 * As compras que contam (itens caros e botas, a primeira de cada), com o segundo em que cada uma saiu do
 * inventário: o que não estava lá no fim virou parte de uma compra mais cara feita depois (no mesmo segundo ou
 * mais tarde), de preferência uma que ficou até o fim (o Kaya do Meteor Hammer, o Ultimate Orb da Linken).
 */
export function purchases(players: EventPlayer[]): ItemMark[] {
  return players
    .flatMap((p, player) => {
      const kept = finalFamilies(p.raw);
      const buys = importantBuys(p.raw, player).sort((a, b) => a.t - b.t);
      return buys.map((m) => {
        if (kept.has(m.family)) return m;
        const bigger = buys.filter((n) => n !== m && n.t >= m.t && n.cost > m.cost);
        const into = bigger.find((n) => kept.has(n.family)) ?? bigger[0];
        return { ...m, until: into?.t ?? null };
      });
    })
    .sort((a, b) => a.t - b.t);
}

export function neutrals(players: EventPlayer[]): ItemMark[] {
  return players
    .flatMap((p, player) =>
      (records(p.raw, "neutral_item_history") ?? []).flatMap((entry) => {
        const t = timeOf(entry);
        const name = text(entry.item_neutral);
        return t === null || !name ? [] : [itemMark(t, player, name)];
      }),
    )
    .sort((a, b) => a.t - b.t);
}
