import { createElement, type ComponentProps } from "react";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import pt from "../../../messages/pt.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import { AbasBeneficios, AtalhoLojaShards } from "./abas-beneficios";
import { BeneficioRelatorio } from "./relatorio";
import { BeneficioShards } from "./shards";

describe("painel de benefícios do Battle Pass", () => {
  it("liga cada aba ao painel e entrega só o primeiro visível no HTML", () => {
    const html = renderToStaticMarkup(createElement(AbasBeneficios, {
      tabs: [
        { id: "relatorio", label: "Relatório", content: "Relatório" },
        { id: "regras", label: "Regras", content: "Termos" },
      ],
      label: "Benefícios",
    }));
    expect(html).toContain('role="tablist" aria-label="Benefícios"');
    expect(html).toContain('aria-selected="true" aria-controls="beneficio-relatorio"');
    expect(html).toContain('aria-selected="false" aria-controls="beneficio-regras"');
    expect(html).toMatch(/<div id="beneficio-relatorio"[^>]*aria-labelledby="aba-relatorio"[^>]*>Relatório/);
    expect(html).toMatch(/<div id="beneficio-regras"[^>]*aria-labelledby="aba-regras"[^>]*hidden[^>]*>Termos/);
    expect(html.match(/ hidden=/g)).toHaveLength(1);
  });

  it.each([
    ["pt", pt, "/planos/shards"],
    ["en", en, "/plans/shards"],
    ["es", es, "/planes/shards"],
  ] as const)("mantém o bônus, a prévia opcional e um só link para a loja em %s", (locale, messages, href) => {
    const props: ComponentProps<typeof NextIntlClientProvider> = {
      locale,
      messages: { battlepass: messages.battlepass, planos: messages.planos },
      timeZone: "America/Sao_Paulo",
      children: createElement("div", null,
        createElement(AtalhoLojaShards),
        createElement(BeneficioRelatorio, { acesso: null }),
        createElement(BeneficioShards),
      ),
    };
    const html = renderToStaticMarkup(jsx(NextIntlClientProvider, props));
    expect(html).toContain('href="' + href + '"');
    expect(html.match(/id="shards"/g)).toHaveLength(1);
    expect(html).toContain('data-bp-bonus=');
    expect(html).toContain("data-bp-replay-exemplo");
    expect(html).toContain('href="/partida/historico/8876899542/replay?origem=planos"');
    expect(html).toContain("Nyx Assassin");
    expect(html).toContain("7.41");
    expect(html).toContain("/planos/nyx-8876899542-453-384.webp");
    expect(html).toContain("/planos/nyx-8876899542-453-256.webp");
    expect(html).not.toContain("data-shards-ganhar");
    expect(html).not.toMatch(/Tinker|relatorio-formuladota.*webp|minhas-partidas.*webp/i);
  });
});
