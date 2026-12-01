"use client";

// A aba Gráficos do admin com ?linha=a, b ou c: a barra das versões e a versão escolhida da linha do tempo.
// Recebe só dados (a linha do tempo montada no servidor).

import type { LabVariant } from "@/lib/dota/timeline/lab";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { LabSwitch } from "./lab-switch";
import { VariantA } from "./variant-a";
import { VariantB } from "./variant-b";
import { VariantC } from "./variant-c";

export function TimelineLabView({ variant, data, matchId }: { variant: LabVariant; data: TimelineData; matchId: string }) {
  return (
    <div className="flex flex-col gap-3">
      <LabSwitch matchId={matchId} active={variant} />
      {variant === "a" && <VariantA data={data} />}
      {variant === "b" && <VariantB data={data} />}
      {variant === "c" && <VariantC data={data} />}
    </div>
  );
}
