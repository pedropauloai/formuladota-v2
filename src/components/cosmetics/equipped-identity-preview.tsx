"use client";

import type { EquippedCosmetics } from "@/lib/queries/cosmetics";
import { Placa } from "@/app/planos/previa-identidade/colecao";
import { isAdminPlateModel } from "@/lib/cosmetics-admin-catalog";
import { AdminCosmeticPreview } from "@/components/cosmetics/admin-cosmetic-preview";
import { SeloEquipado } from "@/components/cosmetics/selo-equipado";

export function EquippedIdentityPreview({ name, cosmetics, part = "both" }: {
  name: string;
  part?: "both" | "name" | "seal";
  cosmetics: Pick<EquippedCosmetics, "badge" | "adminIdentity">;
}) {
  const { badge, adminIdentity } = cosmetics;
  const plate = adminIdentity?.plate?.assetRef.modelo;
  return <>
    {part !== "seal" && <span className="relative block min-w-0 truncate">
      {isAdminPlateModel(plate) ? <Placa key={plate} nome={name} acabamento={plate} entrada={0} /> : name}
    </span>}
    {part !== "name" && (adminIdentity?.seal ? <AdminCosmeticPreview item={adminIdentity.seal} />
       : badge && <SeloEquipado asset={badge} />)}
  </>;
}
