"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { TimelineData } from "@/lib/dota/timeline/types";
import { useTimelineWithReplay } from "./use-replay";
import { useTimeline, type TimelineApi } from "./use-timeline";

type TimelineSessionValue = { data: TimelineData; api: TimelineApi };
const Session = createContext<TimelineSessionValue | null>(null);

/** One match, one STRATZ fetch, one clock and hero selection across both tabs. */
export function TimelineSession({ base, url, firstView, active, initialT, initialSelected, children }: {
  base: TimelineData; url: string | null; firstView: "graphs" | "replay"; active: boolean;
  initialT?: number; initialSelected?: number[]; children: ReactNode;
}) {
  const data = useTimelineWithReplay(base, url);
  const api = useTimeline(data, "networth", firstView === "replay", active, { initialT, initialSelected });
  return <Session.Provider value={{ data, api }}>{children}</Session.Provider>;
}

export function useTimelineSession() {
  const session = useContext(Session);
  if (!session) throw new Error("TimelineSession ausente");
  return session;
}
