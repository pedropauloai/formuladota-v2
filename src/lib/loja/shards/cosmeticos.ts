// Os cosméticos da coleção que se trocam por Shards (os de mérito), com o preço pela raridade e se quem está
// logado já tem cada um (pelo nível ou por troca). Leitura pela sessão: o catálogo é público, e a posse e o nível
// de cada um saem da própria conta.

import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isRetiredCosmetic } from "@/lib/cosmetic-retirement";
import { xpProgress } from "@/lib/levels";
import { meetsRequirement, type CosmeticRarity, type CosmeticRequirement, type CosmeticSlot } from "@/lib/cosmetics";
import { precoDoCosmetico } from "./trocas";

export interface CosmeticoATroca {
  id: string;
  slug: string;
  slot: CosmeticSlot;
  name: string;
  rarity: CosmeticRarity;
  assetRef: Record<string, unknown>;
  preco: number;
  jaTem: boolean;
}

// A ordem dos tipos na vitrine: anel e moldura (no avatar) primeiro, depois fundo, fumaça e selo.
const ORDEM_DO_SLOT: CosmeticSlot[] = ["ring", "frame", "profile_theme", "smoke", "badge", "name_effect", "notification_sound", "chat_reaction"];

interface LinhaDoCosmetico {
  id: string;
  slug: string;
  slot: string;
  name: string;
  rarity: string;
  requirement: unknown;
  asset_ref: unknown;
  sort_order: number;
}

export interface VitrineDeCosmeticos {
  /** Nível de quem está logado (1 para visitante): a prévia do anel mostra o número dele. */
  nivel: number;
  itens: CosmeticoATroca[];
}

export async function lerCosmeticosATroca(userId: string | null): Promise<VitrineDeCosmeticos> {
  const supabase = await createClient();
  const [catalogo, posse, nivel] = await Promise.all([
    supabase.from("cosmetics").select("id, slug, slot, name, rarity, requirement, asset_ref, sort_order").eq("active", true),
    userId ? supabase.from("user_cosmetics").select("cosmetic_id").eq("user_id", userId) : Promise.resolve({ data: [] as { cosmetic_id: string }[] }),
    userId ? supabase.from("user_levels").select("total_xp_earned").eq("user_id", userId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (catalogo.error) throw new Error(`ler os cosméticos falhou: ${catalogo.error.message}`);
  const meus = new Set((posse.data ?? []).map((p) => p.cosmetic_id));
  const level = userId ? xpProgress(nivel.data?.total_xp_earned ?? 0).level : 1;
  const itens = ((catalogo.data ?? []) as LinhaDoCosmetico[]).flatMap((c): CosmeticoATroca[] => {
    if (isRetiredCosmetic(c.slug)) return [];
    const requirement = (c.requirement ?? { kind: "free" }) as CosmeticRequirement;
    const rarity = c.rarity as CosmeticRarity;
    const preco = precoDoCosmetico({ rarity, requirement });
    if (preco === null) return [];
    const jaTem = userId !== null && (meus.has(c.id) || meetsRequirement(requirement, level));
    return [{ id: c.id, slug: c.slug, slot: c.slot as CosmeticSlot, name: c.name, rarity, assetRef: (c.asset_ref ?? {}) as Record<string, unknown>, preco, jaTem }];
  });
  const ordem = new Map(((catalogo.data ?? []) as LinhaDoCosmetico[]).map((c) => [c.id, c.sort_order]));
  itens.sort(
    (a, b) => a.preco - b.preco || ORDEM_DO_SLOT.indexOf(a.slot) - ORDEM_DO_SLOT.indexOf(b.slot) || (ordem.get(a.id) ?? 0) - (ordem.get(b.id) ?? 0)
  );
  return { nivel: level, itens };
}
