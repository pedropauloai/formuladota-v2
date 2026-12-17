"use server";

// Server action do admin pra ligar/desligar feature flags (tabela feature_flags,
// migration 102). Só admin (requireAdmin). Escrita via service role (RLS só libera
// leitura pública). Revalida o layout inteiro — as flags afetam o shell (topbar etc).

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/app/admin/pros/admin-gate";
import { createServiceClient } from "@/lib/supabase/service";
import type { FeatureFlagKey } from "@/lib/queries/feature-flags";

export type SetFlagResult = { success: true } | { success: false; error: string };

export async function setFeatureFlag(
  key: FeatureFlagKey,
  enabled: boolean
): Promise<SetFlagResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return { success: false, error: gate.error };

  const service = createServiceClient();
  const table = service.from("feature_flags" as never) as unknown as {
    upsert: (v: Record<string, unknown>, options: { onConflict: string }) => PromiseLike<{ error: { message: string } | null }>;
    update: (v: Record<string, unknown>) => {
      eq: (c: string, val: string) => PromiseLike<{ error: { message: string } | null }>;
    };
  };
  const values = { enabled, updated_at: new Date().toISOString() };
  // Chave nova: cria o registro só quando o admin usar o controle pela primeira vez.
  const { error } = key === "times_torneios_nav"
    ? await table.upsert({ key, ...values, description: "Times e Torneios na barra da Liga" }, { onConflict: "key" })
    : await table.update(values).eq("key", key);
  if (error) return { success: false, error: error.message };

  // Flags mudam a UI em toda rota (topbar, sidebar, menu) → revalida tudo.
  revalidatePath("/", "layout");
  return { success: true };
}
