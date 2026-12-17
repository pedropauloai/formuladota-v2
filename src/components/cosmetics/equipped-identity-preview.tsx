"use client";

import type { EquippedCosmetics } from "@/lib/queries/cosmetics";
import { Placa } from "@/app/planos/previa-identidade/colecao";
import { isAdminPlateModel } from "@/lib/cosmetics-admin-catalog";
import { AdminCosmeticPreview } from "@/components/cosmetics/admin-cosmetic-preview";
import { SeloEquipado } from "@/components/cosmetics/selo-equipado";

export function EquippedIdentityPreview({ name, cosmetics }: {
  name: string;
  cosmetics: Pick<EquippedCosmetics, "badge" | "adminIdentity">;
}) {
  const { badge, adminIdentity } = cosmetics;
  const plate = adminIdentity?.plate?.assetRef.modelo;
  return <>
    <span className="relative block min-w-0 truncate">
      {isAdminPlateModel(plate) ? <Placa key={plate} nome={name} acabamento={plate} entrada={0} /> : name}
    </span>
    {adminIdentity?.seal ? <AdminCosmeticPreview item={adminIdentity.seal} />
      : badge && <SeloEquipado asset={badge} />}
  </>;
}
