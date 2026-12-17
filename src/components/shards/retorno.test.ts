import { createElement, type ComponentProps, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { jsx } from "react/jsx-runtime";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { safeInternalPath } from "@/lib/safe-next";
import { Pacotes } from "./pacotes";
import { Trocas } from "./trocas";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/sound/hooks", () => ({ useSound: () => vi.fn() }));
vi.mock("@/components/loja/card-payment-box", () => ({ CardPaymentBox: () => null }));
vi.mock("@/components/loja/pix-panel", () => ({ PixPanel: () => null }));
vi.mock("@/app/planos/shards-actions", () => ({
  comprarShards: vi.fn(),
  conferirCompraDeShards: vi.fn(),
  trocarShardsPorCosmetico: vi.fn(),
  trocarShardsPorPartida: vi.fn(),
}));

const MENSAGENS = { pt, en, es };
type Idioma = keyof typeof MENSAGENS;

function render(locale: Idioma, children: ReactElement) {
  const props: ComponentProps<typeof NextIntlClientProvider> = {
    locale, messages: MENSAGENS[locale], timeZone: "America/Sao_Paulo", children,
  };
  return renderToStaticMarkup(jsx(NextIntlClientProvider, props));
}

function encontrarHref(html: string, path: string) {
  const href = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])
    .find((value) => value?.startsWith(path + "?next="));
  expect(href).toBeDefined();
  return new URL(href ?? "/", "http://localhost");
}

describe("retorno pelos botões reais de Shards", () => {
  const cosmeticos = { nivel: 1, itens: [] };
  it.each([
    ["pt", "/planos/shards", "/vincular/steam"],
    ["en", "/plans/shards", "/link/steam"],
    ["es", "/planes/shards", "/vincular/steam"],
  ] as const)("leva %s de volta à loja após autenticar", (locale, retorno, caminhoSteam) => {
    const pacotes = render(locale, createElement(Pacotes, {
      pacotes: [{
        id: "fixture", slug: "fixture", label: "Pacote fictício", precoCents: 1_000,
        shards: 1_000, bonusPct: 0, bonusShards: 0,
      }],
      logado: false, pendente: null, mpPublicKey: null,
    }));
    const visitante = render(locale, createElement(Trocas, { saldo: null, temSteam: false, cosmeticos }));
    const semSteam = render(locale, createElement(Trocas, { saldo: 1_900, temSteam: false, cosmeticos }));
    for (const html of [pacotes, visitante]) {
      const link = encontrarHref(html, "/login");
      expect(link.searchParams.get("next")).toBe(retorno);
      expect(link.hash).toBe("");
    }
    const link = encontrarHref(semSteam, caminhoSteam);
    expect(safeInternalPath(link.searchParams.get("next"))).toBe(retorno);
    expect(link.hash).toBe("");
  });
});
