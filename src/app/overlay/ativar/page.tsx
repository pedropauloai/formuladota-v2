import { redirect } from "next/navigation";
import { OVERLAY_ACTIVATION_ANCHOR, overlayActivationResult } from "@/lib/overlay/activation-view";

export default async function AtivarOverlay({ searchParams }: { searchParams: Promise<{ estado?: string | string[] }> }) {
  const result = overlayActivationResult((await searchParams).estado);
  redirect(result ? `/overlay?estado=${result}#ativar` : OVERLAY_ACTIVATION_ANCHOR);
}
