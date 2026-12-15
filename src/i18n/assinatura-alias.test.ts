import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import config from "../../next.config";
import { localizePath, localeFromPath } from "./pathnames";
import { proxy } from "../proxy";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));
vi.mock("@/lib/env", () => ({
  publicEnv: {
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:45521",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "somente-fixture",
  },
}));

describe("links antigos da assinatura", () => {
  it.each([
    ["en", "/subscription", "/plans"],
    ["es", "/suscripcion", "/planes"],
  ] as const)("encaminha a URL %s para Planos no idioma do link", async (locale, source, destination) => {
    const redirects = await config.redirects?.();
    expect(localizePath("/assinatura", locale)).toBe(source);
    expect(localizePath("/planos", locale)).toBe(destination);
    expect(localeFromPath(destination)).toBe(locale);
    expect(redirects?.filter((rule) => rule.source === source)).toEqual([
      { source, destination, permanent: true },
    ]);
  });

  it.each([
    ["/plans", "en", "es"],
    ["/planes", "es", "en"],
  ] as const)("leva %s para Planos com o idioma do slug e a consulta anual", async (destination, locale, cookie) => {
    const request = new NextRequest(`http://127.0.0.1:35444${destination}?plano=anual&utm_source=fixture`, {
      headers: { cookie: `NEXT_LOCALE=${cookie}`, "accept-language": "pt-BR" },
    });
    const response = await proxy(request);
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      new URL("/planos?plano=anual&utm_source=fixture", request.nextUrl.href).href,
    );
    expect(response.headers.get("x-middleware-request-x-fd-locale")).toBe(locale);
    expect(response.headers.has("location")).toBe(false);
  });

  it("mantém o retorno em português no App Router e a campanha do atalho da live", async () => {
    const redirects = await config.redirects?.();
    expect(redirects?.some((rule) => rule.source === "/assinatura")).toBe(false);
    expect(redirects?.find((rule) => rule.source === "/battlepass")).toEqual({
      source: "/battlepass",
      destination: "/planos?utm_source=live&utm_medium=chat&utm_campaign=battlepass",
      permanent: false,
    });
  });
});
