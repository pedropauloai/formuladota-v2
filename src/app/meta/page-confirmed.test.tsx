import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";
import { sampleWindow, type HighMmrMatch } from "@/lib/dota/meta/high-mmr";
import { ConfirmedMetaPanel } from "@/components/meta/confirmed-meta-panel";
import Page from "./page";

const getHighMmr = vi.hoisted(() => vi.fn());
vi.mock("@/lib/dota/meta/high-mmr-server", () => ({ getHighMmr }));
vi.mock("@/lib/dota/meta/page-data", () => { throw Error("A rota não pode carregar a amostra Imortal geral"); });
vi.mock("@/lib/seo", () => ({ pagePreview: vi.fn() }));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: ({ children }: { children: ReactNode }) => children }));

type PanelProps = Parameters<typeof ConfirmedMetaPanel>[0];
function panel(node: unknown): PanelProps | undefined {
  if (!node || typeof node !== "object") return;
  const element = node as ReactElement<{ children?: unknown }>;
  if (element.type === ConfirmedMetaPanel) return element.props as PanelProps;
  return panel(element.props?.children);
}

const start = 1795507200;
const match = (i: number, withRoles: boolean): HighMmrMatch => ({
  id: String(i + 1), start: start + i + 1, mmr: 7450,
  picks: Array.from({length:10}, (_, k) => [k + 1, k < 5]),
  ...(withRoles ? {positions:[1,2,3,4,5,1,2,3,4,5]} : {}),
});
const sample = { patch: "7.42a", ...sampleWindow([match(0, true), match(1, false)], start + 999, start) };

describe("/meta usa exclusivamente a amostra 7k+ do patch atual", () => {
  beforeEach(() => getHighMmr.mockReset().mockResolvedValue(sample));

  it("lê uma vez; links legados preservam posição e busca, não período, faixa ou mínimo", async () => {
    const props = panel(await Page({ searchParams: Promise.resolve({ position:"2", faixa:"ca", period:"previous", q:"Axe", min:"2000" }) }))!;
    expect(getHighMmr).toHaveBeenCalledTimes(1);
    expect(props.state).toMatchObject({ role:"2", faixa:null, period:"patch", q:"Axe", min:500 });
    expect(props.patch).toBe("7.42a");
    expect(props.data?.all.games).toBe(2);
    expect(props.data?.selected?.games).toBe(1);
    expect(props.data?.selected?.rows.length).toBeGreaterThan(0);
    expect(props.data?.selected?.rows.every(r => r.letter === null && r.matches === 1)).toBe(true);
  });

  it("separa ausência de posições confirmadas sem completar com outra base", async () => {
    getHighMmr.mockResolvedValue({ ...sample, withPositions:undefined, byPosition:undefined });
    const props = panel(await Page({ searchParams: Promise.resolve({position:"2"}) }))!;
    expect(props.data?.all.games).toBe(2);
    expect(props.data?.selected).toBeNull();
  });

  it("indisponibilidade não ativa fallback nem exibe outro patch", async () => {
    getHighMmr.mockRejectedValue(new Error("offline"));
    const props = panel(await Page({ searchParams: Promise.resolve({}) }))!;
    expect(props.data).toBeNull();
    expect(props.patch).toBeNull();
  });
});
