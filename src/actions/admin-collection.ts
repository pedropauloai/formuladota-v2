"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { adminCosmeticSlot, getAdminCollectionOwner, saveAdminCollectionPick } from "@/lib/admin/cosmetics-collection";
import { getMyCollection } from "@/lib/queries/cosmetics";

export async function toggleAdminCosmetic(itemId: string) {
  if (typeof itemId !== "string" || itemId.length > 102) return { success: false };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { success: false };
  const owner = await getAdminCollectionOwner(db, user.id);
  if (!owner) return { success: false };
  const collection = await getMyCollection(db);
  const item = collection?.slots.flatMap(group => group.items).find(candidate => candidate.id === itemId);
  if (!item?.adminTest) return { success: false };
  await saveAdminCollectionPick(owner, adminCosmeticSlot(item), item.id);
  revalidatePath("/colecao");
  revalidatePath("/me");
  return { success: true };
}
