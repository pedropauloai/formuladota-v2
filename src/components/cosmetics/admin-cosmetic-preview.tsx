"use client";

import { Placa } from "@/app/planos/previa-identidade/colecao";
import { Gravura } from "@/app/planos/previa-identidade/gravura";
import { isAdminPlateModel, isAdminSealModel } from "@/lib/cosmetics-admin-catalog";
import type { Cosmetic } from "@/lib/cosmetics";

export function AdminCosmeticPreview({ item, nome = "FORMULADOTA", animarEntrada = true }: {
  item: Pick<Cosmetic, "slot" | "name" | "assetRef">;
  nome?: string;
  animarEntrada?: boolean;
}) {
  const { kind, modelo } = item.assetRef;
  if (item.slot === "badge" && kind === "admin-seal" && isAdminSealModel(modelo)) {
    return <span className="text-3xl"><Gravura tipo={modelo} rotulo={item.name} /></span>;
  }
  if (item.slot !== "name_effect" || !isAdminPlateModel(modelo)) return null;
  if (kind === "admin-plate" || kind === "admin-entry") {
    return <Placa key={modelo} nome={nome} acabamento={modelo} entrada={animarEntrada ? 0 : undefined} />;
  }
  return null;
}
