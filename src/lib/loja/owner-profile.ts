// A conta do PPA no site: o perfil de coach "pedro-paulo", de onde saem a Steam, a foto e o nome dele.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";

export const OWNER_COACH_SLUG = "pedro-paulo";

/** O id do perfil do PPA; null quando o perfil de coach não existe. */
export async function ownerProfileId(): Promise<string | null> {
  const { data } = await createServiceClient().from("coaches").select("profile_id").eq("slug", OWNER_COACH_SLUG).maybeSingle();
  return data?.profile_id ?? null;
}
