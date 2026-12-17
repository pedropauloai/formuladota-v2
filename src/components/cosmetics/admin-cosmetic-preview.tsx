"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { Placa } from "@/app/planos/previa-identidade/colecao";
import { Gravura } from "@/app/planos/previa-identidade/gravura";
import { isAdminPlateModel, isAdminSealModel } from "@/lib/cosmetics-admin-catalog";
import type { Cosmetic } from "@/lib/cosmetics";

export function AdminCosmeticPreview({ item, nome = "FORMULADOTA", interativo = false, animarEntrada = true }: {
  item: Pick<Cosmetic, "slot" | "name" | "assetRef">;
  nome?: string;
  /** Só habilite fora de um card clicável. */
  interativo?: boolean;
  animarEntrada?: boolean;
}) {
  const [entrada, setEntrada] = useState<number>();
  const locale = useLocale();
  const { kind, modelo } = item.assetRef;
  if (item.slot === "badge" && kind === "admin-seal" && isAdminSealModel(modelo)) {
    return <span className="text-3xl"><Gravura tipo={modelo} rotulo={item.name} /></span>;
  }
  if (item.slot !== "name_effect" || !isAdminPlateModel(modelo)) return null;
  if (kind === "admin-plate") return <Placa nome={nome} acabamento={modelo} />;
  if (kind === "admin-entry") {
    const label = locale === "en" ? "Play entrance" : locale === "es" ? "Reproducir entrada" : "Reproduzir entrada";
    return <div className="flex min-w-0 flex-col items-center gap-1">
      <Placa nome={nome} acabamento={modelo} entrada={animarEntrada ? entrada ?? 0 : undefined} />
      {interativo && <button type="button" className="min-h-6 text-xs text-text-display underline focus-visible:outline" onClick={() => setEntrada((n) => (n ?? 0) + 1)}>
        {label}
      </button>}
    </div>;
  }
  return null;
}
