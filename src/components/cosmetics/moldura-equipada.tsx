import type { FrameAsset } from "@/lib/cosmetics";
import { Aro, type Modelo, type TracadoPreset } from "./aro";

const MODELOS = {
  solid: { brand: "forja", gold: "dourada" },
  animated: { brand: "mistica", gold: "coroa" },
} as const satisfies Record<"solid" | "animated", Record<"brand" | "gold", Modelo>>;

/** Interpretamos só a aparência do asset_ref. Seu slug e sua raridade continuam no catálogo. */
export function MolduraEquipada({
  frame,
  destaque,
  reproduzir,
  preset,
}: {
  frame: FrameAsset | null | undefined;
  destaque: boolean;
  reproduzir: boolean;
  preset: TracadoPreset | undefined;
}) {
  if (!frame || frame.kind === "none") return null;
  const modelo = frame.kind === "aro" ? frame.model
    : frame.kind === "tracado" ? "tracado"
    : MODELOS[frame.kind][frame.color];
  const interacao = destaque && frame.kind !== "solid";

  return <Aro
    modelo={modelo}
    equipado
    ativo={reproduzir || interacao}
    umaVolta={!reproduzir}
    preset={preset}
  />;
}
