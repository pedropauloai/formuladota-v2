// Aba Mapas: o minimapa com os wards à esquerda e, ao lado, os filtros e o resumo de visão de cada jogador.
// Sem wards registrados, o aviso fica no lugar do mapa e o resumo continua.

import { useTranslations } from "next-intl";
import { Panel } from "@/components/v2";
import type { PlayerFull } from "@/lib/dota/match-stats";
import type { Ward } from "@/lib/dota/match-vision";
import { VisionMap } from "@/components/match/vision-map";
import { VisionPanel } from "@/components/match/tabs/vision-panel";

export function MapsPanel({ players, wards, minimap }: { players: PlayerFull[]; wards: Ward[]; minimap: string }) {
  const t = useTranslations("scoreboard");
  const summary = <VisionPanel players={players} />;
  if (wards.length > 0) return <VisionMap wards={wards} minimap={minimap}>{summary}</VisionMap>;
  return (
    <div className="flex flex-col gap-4">
      <Panel className="px-5 py-4">
        <p className="font-body text-sm text-text-muted">{t("mapNoWards")}</p>
      </Panel>
      {summary}
    </div>
  );
}
