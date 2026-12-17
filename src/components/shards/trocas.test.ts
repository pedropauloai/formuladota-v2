import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import type { VitrineDeCosmeticos } from "@/lib/loja/shards/cosmeticos";
import { Trocas } from "./trocas";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("@/lib/sound/hooks", () => ({ useSound: () => vi.fn() }));
vi.mock("@/app/planos/shards-actions", () => ({
  trocarShardsPorCosmetico: vi.fn(),
  trocarShardsPorPartida: vi.fn(),
}));
vi.mock("@/components/cosmetics/cosmetic-card", () => ({ CosmeticPreview: () => null }));

const cosmeticos: VitrineDeCosmeticos = {
  nivel: 1,
  itens: [
    { id: "l", slug: "l", slot: "frame", name: "Coroa Solar", rarity: "lendario", assetRef: {}, preco: 100, jaTem: false },
    { id: "i", slug: "i", slot: "frame", name: "Mística", rarity: "imortal", assetRef: {}, preco: 200, jaTem: false },
  ],
};

describe("raridades nas trocas de Shards", () => {
  it.each([
    ["pt", pt, "Lendário", "Imortal"],
    ["en", en, "Legendary", "Immortal"],
    ["es", es, "Legendario", "Inmortal"],
  ] as const)("distingue Lendário de Imortal pelo rótulo do idioma %s", (locale, messages, lendario, imortal) => {
    const provider: ComponentProps<typeof NextIntlClientProvider> = {
      locale, messages, timeZone: "UTC",
      children: createElement(Trocas, { saldo: null, temSteam: false, cosmeticos }),
    };
    const html = renderToStaticMarkup(createElement(NextIntlClientProvider, provider));
    const marcadores = [...html.matchAll(/data-raridade="(lendario|imortal)"[^>]*>(<svg[^]*?<\/svg>)([^<]+)<\/span>/g)]
      .map(([, grau, svg, rotulo]) => [grau, rotulo, (svg?.match(/<path\s/g) ?? []).length]);
    expect(marcadores).toEqual([["lendario", lendario, 4], ["imortal", imortal, 5]]);
  });
});
