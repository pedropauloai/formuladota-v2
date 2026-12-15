import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MatchRoomStatus } from "./match-room-status";
import type { MatchRoomPhase } from "@/lib/queue/match-room-progress";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("@/app/queue/ready-check-actions", () => ({ getMatchRouteId: vi.fn(), getLobbyQueueStatus: vi.fn() }));

const html = (initialPhase: MatchRoomPhase) => renderToStaticMarkup(createElement(MatchRoomStatus, {
  lobbyId: "fake-room", initialPhase,
}, "senha-ficticia"));

describe("estado visível da sala", () => {
  it("espera confirmação sem prometer convite nem horário", () => {
    const markup = html("waiting");
    expect(markup).toContain('data-match-room-phase="waiting"');
    expect(markup).toContain("roomStatusWaiting");
    expect(markup).not.toContain("roomStatusCreating");
    expect(markup).not.toContain("senha-ficticia");
  });

  it("só orienta conferir o convite quando há sala registrada", () => {
    expect(html("lobby_registered")).toContain("roomStatusCreatingBody");
    expect(html("lobby_registered")).toContain("senha-ficticia");
  });

  it("não exibe a espera após o lançamento", () => {
    expect(html("in_progress")).toBe("");
  });

  it.each(["unavailable", "closed"] as const)("mostra saída explícita quando %s", (phase) => {
    const markup = html(phase);
    expect(markup).toContain('role="alert"');
    expect(markup).toContain('href="/liga"');
    expect(markup).not.toContain("roomStatusWaiting");
    expect(markup).not.toContain("senha-ficticia");
  });
});
