import { describe, expect, it } from "vitest";
import { OWNER } from "@/lib/loja/owner";
import { avatarDaConta } from "./avatar-da-conta";

const DA_STEAM = "https://avatars.steamstatic.com/abc_full.jpg";

describe("avatarDaConta", () => {
  it("a conta do PPA guarda o retrato da página da fila, e não a foto da Steam", () => {
    expect(avatarDaConta(DA_STEAM, true)).toBe(OWNER.accountAvatarUrl);
    expect(avatarDaConta(null, true)).toBe(OWNER.accountAvatarUrl);
    expect(OWNER.accountAvatarUrl).toBe(`https://www.formuladota.com.br${OWNER.avatar}`);
  });

  it("as outras contas guardam a foto da Steam, como sempre", () => {
    expect(avatarDaConta(DA_STEAM, false)).toBe(DA_STEAM);
    expect(avatarDaConta(null, false)).toBeNull();
  });
});
