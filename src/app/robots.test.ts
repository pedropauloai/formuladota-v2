import { describe, expect, it } from "vitest";
import robots from "./robots";

// Google uses the longest matching path; a trailing $ anchors the match.
// RFC 9309 / Google path matching compares the path plus query.
function permits(path: string): boolean {
  const group = [robots().rules].flat().find(rule => rule.userAgent === "*");
  if (!group) throw new Error("Expected the default robots group");
  const rules = [
    ...[group.allow ?? []].flat().map(pattern => ({ pattern, allow: true })),
    ...[group.disallow ?? []].flat().map(pattern => ({ pattern, allow: false })),
  ];
  const matches = rules.filter(({ pattern }) => pattern.endsWith("$")
    ? path === pattern.slice(0, -1)
    : path.startsWith(pattern));
  matches.sort((a, b) => b.pattern.length - a.pattern.length || Number(b.allow) - Number(a.allow));
  return matches[0]?.allow ?? true;
}

describe("public browsing rules", () => {
  it.each(["/meta", "/meta/", "/meta/tinker", "/meta/tinker?position=2", "/metodologia", "/minhas-partidas", "/en/meta/tinker"])(
    "allows crawling %s", path => expect(permits(path)).toBe(true),
  );
  it.each(["/me", "/me?tab=historico", "/me/", "/me/config", "/admin", "/api/replay", "/checkout", "/auth/callback", "/dashboard"])(
    "disallows crawling %s", path => expect(permits(path)).toBe(false),
  );
});
