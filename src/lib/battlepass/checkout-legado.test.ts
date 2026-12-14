import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("roteiros históricos de checkout", () => {
  for (const script of ["e2e.mjs", "e2e-anual.mjs"]) {
    const path = fileURLToPath(new URL("../../../scripts/battlepass/" + script, import.meta.url));
    it.each([false, true])("recusa " + script + " antes de ler configuração (com .env.local: %s)", (dotEnv) => {
      const cwd = mkdtempSync(join(tmpdir(), "fd-checkout-legado-"));
      try {
        const fake = "MP_ACCESS_TOKEN=TEST-FIXTURE\nNEXT_PUBLIC_SUPABASE_URL=https://prod-looking.invalid\nSUPABASE_SERVICE_ROLE_KEY=ficticia\n";
        if (dotEnv) writeFileSync(join(cwd, ".env.local"), fake);
        const result = spawnSync(process.execPath, [path], { cwd, env: { NODE_ENV: "test" }, encoding: "utf8", timeout: 5000 });
        expect(result.error).toBeUndefined();
        expect(result.status).toBe(1);
        expect(result.stderr).toContain("Checkout legado bloqueado antes de carregar o ambiente.");
        expect(result.stderr).not.toContain("prod-looking.invalid");
        expect(result.stdout).toBe("");
      } finally {
        rmSync(join(cwd, ".env.local"), { force: true });
        rmdirSync(cwd);
      }
    });
  }
});
