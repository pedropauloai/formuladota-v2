import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShardIcon } from "./shard-icon";

describe("símbolo dos Shards", () => {
  it.each([12, 14, 16, 20, 24])("mantém a assinatura na versão compacta de %d px sem depender de gradiente", (size) => {
    const svg = renderToStaticMarkup(createElement(ShardIcon, { size }));
    expect(svg).toContain(`width="${size}"`);
    expect(svg).toContain("data-shard-icon=");
    expect(svg).toContain("data-shard-stamp=");
    expect(svg).not.toContain("<linearGradient");
    expect(svg).toContain('aria-hidden="true"');
  });

  it("pode nomear a moeda quando o texto ao lado for só um número", () => {
    const svg = renderToStaticMarkup(createElement(ShardIcon, { size: 14, "aria-label": "Shards" }));
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="Shards"');
    expect(svg).not.toContain("aria-hidden");
    expect(svg).toContain('focusable="false"');
  });

  it("cada lapidação solta ou em grupo usa referências SVG locais únicas", () => {
    const svg = renderToStaticMarkup(createElement(Fragment, null,
      createElement(ShardIcon, { size: 46 }),
      createElement(ShardIcon, { size: 100 }),
      createElement(ShardIcon, { size: 100 }),
    ));
    const ids = [...svg.matchAll(/<linearGradient [^>]*\bid="([^"]+)"/g)].map((match) => match[1]);
    const refs = [...svg.matchAll(/\bfill="url\(#([^)]*)\)"/g)].map((match) => match[1]);
    expect(ids.length).toBeGreaterThan(3);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(refs)).toEqual(new Set(ids));
  });
});
