"use client";

// Os textos de cada evento da linha do tempo (o que aparece ao passar o mouse e o que o leitor de tela lê).

import type { useTranslations } from "next-intl";
import { clock } from "@/lib/dota/timeline/instant";
import type { BuildingLife, DeathStop, FightView, ObjectiveMark, TimelineData } from "@/lib/dota/timeline/types";

export type T = ReturnType<typeof useTranslations>;

const LANE_KEY = { top: "laneTop", mid: "laneMid", bot: "laneBot" } as const;

export function buildingLabel(t: T, b: BuildingLife): string {
  const team = t(b.team === "radiant" ? "radiant" : "dire");
  const lane = b.lane ? t(LANE_KEY[b.lane]) : "";
  if (b.kind === "fort") return t("buildingFort", { team });
  if (b.kind === "barracks") return t(b.melee ? "buildingMelee" : "buildingRanged", { lane, team });
  return b.tier === 4 ? t("buildingT4", { team }) : t("buildingTower", { tier: b.tier ?? 1, lane, team });
}

export function objectiveLabel(t: T, data: TimelineData, o: ObjectiveMark): string {
  const hero = o.player === null ? "" : data.players[o.player]?.heroName ?? "";
  const team = t(o.team === "dire" ? "dire" : "radiant");
  const time = clock(o.t);
  switch (o.kind) {
    case "building": {
      const b = data.buildings.find((x) => x.id === o.buildingId);
      return t("evBuilding", { building: b ? buildingLabel(t, b) : "", time });
    }
    case "roshan": {
      const aegis = data.objectives.find((a) => a.kind === "aegis" && a.t >= o.t && a.t - o.t < 60 && a.player !== null);
      const holder = aegis?.player != null ? data.players[aegis.player]?.heroName ?? "" : "";
      return holder ? t("evRoshanAegis", { team, time, hero: holder }) : t("evRoshan", { team, time });
    }
    case "tormentor":
      return t("evTormentor", { team, time });
    case "firstblood":
      return t("evFirstBlood", { hero, time });
    default:
      return t("evAegis", { hero, time });
  }
}

export function fightLabel(t: T, f: FightView, gold: string): string {
  return t("evFight", {
    from: clock(f.start),
    to: clock(f.end),
    radiant: f.direDeaths,
    dire: f.radiantDeaths,
    gold,
    team: t(f.goldSwing >= 0 ? "radiant" : "dire"),
  });
}

export function killerName(t: T, data: TimelineData, d: DeathStop): string {
  if (d.killer !== null) return data.players[d.killer]?.heroName ?? "";
  return t(`killer.${d.killerKind}`);
}

export function deathLabel(t: T, data: TimelineData, d: DeathStop): string {
  return t("evDeath", { victim: data.players[d.victim]?.heroName ?? "", killer: killerName(t, data, d), time: clock(d.t) });
}
