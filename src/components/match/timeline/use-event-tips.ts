"use client";

// Deixa a linha do tempo à mão da dica de acontecimento (src/lib/dota/timeline/tip-source.ts) enquanto esta parte
// da aba Gráficos estiver na tela: as faixas e o minimapa chamam, e a última a sair solta.

import { useEffect } from "react";
import { registrarLinhaDoTempo } from "@/lib/dota/timeline/tip-source";
import type { TimelineData } from "@/lib/dota/timeline/types";

export function useEventTips(data: TimelineData): void {
  useEffect(() => registrarLinhaDoTempo(data), [data]);
}
