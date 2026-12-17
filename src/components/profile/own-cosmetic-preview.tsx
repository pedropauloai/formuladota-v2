"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { EquippedCosmetics } from "@/lib/queries/cosmetics";

/** Session-local view, never written to public mini-profile cache or action responses. */
type OwnPreview = { viewerId: string; cosmetics: EquippedCosmetics };
const OwnPreviewContext = createContext<OwnPreview | null>(null);

export function OwnCosmeticPreviewProvider({ value, children }: { value: OwnPreview | null; children: ReactNode }) {
  return <OwnPreviewContext.Provider value={value}>{children}</OwnPreviewContext.Provider>;
}

export function resolveOwnPreview(value: OwnPreview | null, targetId: string): EquippedCosmetics | null {
  return value?.viewerId === targetId ? value.cosmetics : null;
}

export function useOwnCosmeticPreview(targetId: string) {
  return resolveOwnPreview(useContext(OwnPreviewContext), targetId);
}
