// Queries de cosméticos (Compendium Fase 0). Leitura pública do EQUIPADO (perfil é
// público) + coleção do user logado (pra rota /colecao). Ver docs/foundations/COMPENDIUM.md.

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { additionalAdminCosmetics } from "@/lib/cosmetics-admin-catalog";
import { adminCosmeticSlot, getAdminCollectionOwner, readAdminCollectionPicks } from "@/lib/admin/cosmetics-collection";
import { getLocale } from "next-intl/server";
import { xpProgress } from "@/lib/levels";
import {
  asRingAsset,
  asSmokeAsset,
  asFrameAsset,
  asBadgeAsset,
  profileThemeCss,
  miniProfileThemeCss,
  meetsRequirement,
  type Cosmetic,
  type CosmeticSlot,
  type CosmeticRarity,
  type CosmeticSource,
  type CosmeticRequirement,
  type RingAsset,
  type SmokeAsset,
  type FrameAsset,
  type BadgeAsset,
} from "@/lib/cosmetics";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

interface CosmeticRow {
  id: string;
  slug: string;
  slot: string;
  name: string;
  description: string | null;
  rarity: string;
  source: string;
  requirement: unknown;
  asset_ref: unknown;
  sort_order: number;
}

function rowToCosmetic(r: CosmeticRow): Cosmetic {
  return {
    id: r.id,
    slug: r.slug,
    slot: r.slot as CosmeticSlot,
    name: r.name,
    description: r.description,
    rarity: r.rarity as CosmeticRarity,
    source: r.source as CosmeticSource,
    requirement: (r.requirement ?? { kind: "free" }) as CosmeticRequirement,
    assetRef: (r.asset_ref ?? {}) as Record<string, unknown>,
    sortOrder: r.sort_order,
  };
}

/** O que um user tem equipado, resolvido pros asset_refs por slot. Público. */
export interface EquippedCosmetics {
  ring: RingAsset | null; // null = sem cosmético equipado → front usa default por tier
  smoke: SmokeAsset | null;
  frame: FrameAsset | null;
  badge: BadgeAsset | null;
  /** Fundo do perfil (slot profile_theme) — URL da imagem. null = fundo premium limpo
      (default, Pedro 2026-07-01: sem herói automático de fundo). */
  profileTheme: string | null;
  adminIdentity?: { seal?: CollectionItem; plate?: CollectionItem; entry?: CollectionItem };
}

const EMPTY_EQUIPPED: EquippedCosmetics = {
  ring: null,
  smoke: null,
  frame: null,
  badge: null,
  profileTheme: null,
};

/**
 * Cosméticos equipados de um user (leitura pública). Recebe o client já criado
 * pra reuso no shell/perfil. O cache só vale neste render e para o mesmo cliente e dono.
 */
export const getEquippedForUser = cache(async function getEquippedForUser(
  supabase: ServerClient,
  userId: string
): Promise<EquippedCosmetics> {
  const { data: equipped } = await supabase
    .from("user_equipped")
    .select("slot, cosmetic_id")
    .eq("user_id", userId);

  const ids = (equipped ?? []).map((e) => e.cosmetic_id);
  if (ids.length === 0) return EMPTY_EQUIPPED;

  const { data: cosmetics } = await supabase
    .from("cosmetics")
    .select("slot, asset_ref")
    .in("id", ids);

  return parseEquipped(cosmetics ?? []);
});

type EquippedRow = { slot: string; asset_ref: unknown };

function parseEquipped(cosmetics: EquippedRow[]): EquippedCosmetics {
  const out: EquippedCosmetics = { ...EMPTY_EQUIPPED };
  for (const c of cosmetics) {
    const ref = (c.asset_ref ?? {}) as Record<string, unknown>;
    if (c.slot === "ring") out.ring = asRingAsset(ref);
    else if (c.slot === "smoke") out.smoke = asSmokeAsset(ref);
    else if (c.slot === "frame") out.frame = asFrameAsset(ref);
    else if (c.slot === "badge") out.badge = asBadgeAsset(ref);
    else if (c.slot === "profile_theme") out.profileTheme = profileThemeCss(ref);
  }
  return out;
}

export type MiniProfileCosmetics = Pick<EquippedCosmetics, "ring" | "frame" | "badge" | "profileTheme">;

/** Só para o cartão aberto: uma leitura do equipado pela FK pública, nunca da posse privada. */
export async function getMiniProfileCosmetics(
  supabase: ServerClient,
  userId: string
): Promise<MiniProfileCosmetics> {
  const { data } = await supabase
    .from("user_equipped")
    .select("slot, cosmetics!inner(slot, asset_ref)")
    .eq("user_id", userId)
    .eq("cosmetics.active", true)
    .in("slot", ["frame", "ring", "badge", "profile_theme"]);

  // A FK aponta para uma peça. Sem tipos gerados no cliente SSR, o SDK também infere listas.
  const rows: { slot: string; cosmetics: EquippedRow | EquippedRow[] | null }[] = data ?? [];
  return projectMiniProfileCosmetics(rows);
}

type MiniEquippedRow = { slot: string; cosmetics: EquippedRow | EquippedRow[] | null };

function projectMiniProfileCosmetics(rows: MiniEquippedRow[]): MiniProfileCosmetics {
  const { ring, frame, badge, profileTheme } = parseEquipped(rows.flatMap(({ slot, cosmetics }) => {
    const items = Array.isArray(cosmetics) ? cosmetics : [cosmetics];
    const item = items[0];
    return items.length === 1 && item && item.slot === slot ? [item] : [];
  }));
  return { ring, frame, badge, profileTheme: miniProfileThemeCss(profileTheme) };
}

/** Batch of active, equipped public assets only. Never reads inventory or admin previews. */
export async function getPublicCompactCosmeticsByUserIds(supabase: ServerClient, friendIds: string[]) {
  const ids = [...new Set(friendIds)];
  const result = new Map<string, Pick<MiniProfileCosmetics, "ring" | "frame" | "badge">>();
  for (let start = 0; start < ids.length; start += 100) {
    const batch = ids.slice(start, start + 100);
    const accepted = new Set(batch);
    const { data, error } = await supabase
      .from("user_equipped")
      .select("user_id, slot, cosmetics!inner(slot, asset_ref)")
      .in("user_id", batch)
      .in("slot", ["frame", "ring", "badge"])
      .eq("cosmetics.active", true);
    if (error) continue;
    const grouped = new Map<string, MiniEquippedRow[]>();
    for (const row of (data ?? []) as (MiniEquippedRow & { user_id: string })[]) {
      if (!accepted.has(row.user_id)) continue;
      const group = grouped.get(row.user_id) ?? [];
      group.push(row);
      grouped.set(row.user_id, group);
    }
    for (const [id, rows] of grouped) {
      const { ring, frame, badge } = projectMiniProfileCosmetics(rows);
      result.set(id, { ring, frame, badge });
    }
  }
  return result;
}

// --- Coleção do user logado (rota /colecao) ----------------------------------

export interface CollectionItem extends Cosmetic {
  owned: boolean; // tem direito (mérito) OU posse materializada
  equipped: boolean;
  adminTest?: true;
}

export interface CollectionSlot {
  slot: CosmeticSlot;
  items: CollectionItem[];
}

export interface MyCollection {
  level: number;
  slots: CollectionSlot[];
}

/**
 * Coleção completa do user logado: catálogo + o que ele já desbloqueou (mérito
 * calculado no TS, ou posse materializada) + o que está equipado. Agrupado por slot.
 */
export const getMyCollection = cache(async function getMyCollection(client?: ServerClient): Promise<MyCollection | null> {
  const supabase = client ?? await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: catalog }, { data: levelRow }, { data: owned }, { data: equipped }] =
    await Promise.all([
      supabase
        .from("cosmetics")
        .select(
          "id, slug, slot, name, description, rarity, source, requirement, asset_ref, sort_order"
        )
        .eq("active", true)
        .order("slot")
        .order("sort_order"),
      supabase
        .from("user_levels")
        .select("total_xp_earned")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase.from("user_cosmetics").select("cosmetic_id").eq("user_id", user.id),
      supabase.from("user_equipped").select("cosmetic_id").eq("user_id", user.id),
    ]);

  const { level } = xpProgress(levelRow?.total_xp_earned ?? 0);
  const ownedIds = new Set((owned ?? []).map((o) => o.cosmetic_id));
  const equippedIds = new Set((equipped ?? []).map((e) => e.cosmetic_id));

  const owner = await getAdminCollectionOwner(supabase, user.id);
  const picks = owner ? await readAdminCollectionPicks(owner) : null;
  const bySlot = new Map<CosmeticSlot, CollectionItem[]>();
  const items = ((catalog ?? []) as CosmeticRow[]).map(rowToCosmetic);
  if (owner) items.push(...additionalAdminCosmetics(items, await getLocale()));
  for (const c of items) {
    const item: CollectionItem = {
      ...c,
      owned: Boolean(owner) || ownedIds.has(c.id) || meetsRequirement(c.requirement, level),
      equipped: picks ? picks[adminCosmeticSlot(c)] === c.id : equippedIds.has(c.id),
      ...(owner ? { adminTest: true as const } : {}),
    };
    const list = bySlot.get(c.slot) ?? [];
    list.push(item);
    bySlot.set(c.slot, list);
  }

  const slots: CollectionSlot[] = [...bySlot.entries()].map(([slot, items]) => ({
    slot,
    items,
  }));
  return { level, slots };
});

/** Only for the current profile and shell; public profile and mini-profile never use test picks. */
export async function getOwnEquippedWithAdminTest(supabase: ServerClient, userId: string) {
  const existing = await getEquippedForUser(supabase, userId);
  const owner = await getAdminCollectionOwner(supabase, userId);
  if (!owner) return existing;
  const collection = await getMyCollection(supabase);
  const selected = (collection?.slots ?? []).flatMap(({ items }) =>
    items.filter(item => item.adminTest && item.equipped)
  );
  const rows = selected.map(item => ({ slot: item.slot, asset_ref: item.assetRef }));
  const seal = selected.find(item => item.assetRef.kind === "admin-seal");
  const plate = selected.find(item => item.assetRef.kind === "admin-plate");
  const entry = selected.find(item => item.assetRef.kind === "admin-entry");
  const overlay = parseEquipped(rows);
  const bySlot = new Set(rows.map(row => row.slot));
  return {
    ring: bySlot.has("ring") ? overlay.ring : existing.ring,
    frame: bySlot.has("frame") ? overlay.frame : existing.frame,
    smoke: bySlot.has("smoke") ? overlay.smoke : existing.smoke,
    badge: bySlot.has("badge") ? (overlay.badge ?? existing.badge) : existing.badge,
    profileTheme: bySlot.has("profile_theme") ? overlay.profileTheme : existing.profileTheme,
    adminIdentity: { seal, plate, entry },
  };
}
