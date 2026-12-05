// O filtro por herói e por papel da página de replay (Fatia 2, passo 2 do plano).
// Filtrar = focar o herói (reaproveita o `dim` do hero-layer.tsx: os outros
// apagam e o rastro fica só no foco) e filtrar o feed de eventos. Não é um
// filtro novo no mapa: é a seleção que já existe, com cara de filtro.
//
// A posição (1–5) e o papel (core/suporte) vêm de TimelinePlayer.position /
// .role (preenchidos em build.ts com posicaoDe/funcaoDe). Sem posição, o
// jogador cai em "Todos" e não aparece nem em Core nem em Suporte.

"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { TimelineApi } from "./use-timeline";
import type { TimelineData } from "@/lib/dota/timeline/types";

export type RoleFilter = "todos" | "core" | "suporte";

export interface HeroFilterValue {
  player: number | null;
  role: RoleFilter;
}

export const NO_FILTER: HeroFilterValue = { player: null, role: "todos" };

export function HeroFilter({ data, api, value, onChange }: {
  data: TimelineData;
  api: TimelineApi;
  value: HeroFilterValue;
  onChange: (next: HeroFilterValue) => void;
}) {
  const t = useTranslations("linhaTempo");
  const roles: { id: RoleFilter; label: string }[] = [
    { id: "todos", label: t("replayFilterAll") },
    { id: "core", label: t("replayFilterCore") },
    { id: "suporte", label: t("replayFilterSupport") },
  ];
  const players = data.players.filter((p) => value.role === "todos" || p.role === value.role);
  const pick = (player: number | null) => {
    if (player !== null) api.focus(player);
    else if (value.player !== null) api.toggle(value.player);
    onChange({ ...value, player });
  };
  return (
    <section aria-label={t("replayFilterAria")} className="flex flex-col gap-2">
      <div role="group" aria-label={t("replayFilterAria")} className="flex flex-wrap gap-1">
        {roles.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={value.role === r.id}
            onClick={() => onChange({ player: value.role === r.id ? value.player : null, role: r.id })}
            className={cn(
              "min-h-8 rounded-sm px-2.5 font-display text-sm font-semibold",
              value.role === r.id ? "bg-gold-bright text-bg-deep" : "bg-bg-elevated text-text-body hover:bg-bg-deep",
            )}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {players.map((p) => {
          const active = value.player === p.index;
          return (
            <button
              key={p.index}
              type="button"
              aria-pressed={active}
              title={`${p.heroName} — ${p.name}`}
              onClick={() => pick(active ? null : p.index)}
              className={cn(
                "relative size-9 overflow-hidden rounded-sm ring-2 transition-opacity",
                active ? "opacity-100 ring-gold-bright" : "opacity-70 ring-transparent hover:opacity-100",
              )}
            >
              {p.heroIcon && <Image src={p.heroIcon} alt={p.heroName} width={36} height={36} unoptimized className="size-full object-cover" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
