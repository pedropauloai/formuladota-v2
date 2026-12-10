import { describe, expect, it } from "vitest";
import { isMetaAlertTask, metaAlertChannel } from "./meta-alert-channel";

const ops = "https://discord.com/api/webhooks/1234/ops";
const sales = "https://discord.com/api/webhooks/5678/sales";

describe("alertas do Meta", () => {
  it("separa apenas as tarefas do Meta das vendas", () => {
    for (const task of ["meta", "meta-7000", "meta-herois"]) expect(isMetaAlertTask(task)).toBe(true);
    expect(isMetaAlertTask("loja-conciliacao")).toBe(false);
    expect(isMetaAlertTask("sala-voz")).toBe(false);
  });

  it("nunca usa vendas nem teste como alternativa, nem marca alguém", () => {
    expect(metaAlertChannel(false, { SALES_DISCORD_WEBHOOK_URL: sales })).toBeNull();
    expect(metaAlertChannel(false, { SALES_DISCORD_WEBHOOK_URL: sales, META_OPS_DISCORD_WEBHOOK_URL: sales })).toBeNull();
    expect(metaAlertChannel(false, { SALES_DISCORD_TEST_WEBHOOK_URL: ops, META_OPS_DISCORD_WEBHOOK_URL: ops })).toBeNull();
    expect(metaAlertChannel(true, { META_OPS_DISCORD_WEBHOOK_URL: ops })).toBeNull();
    expect(metaAlertChannel(false, { META_OPS_DISCORD_WEBHOOK_URL: ops, PEDRO_DISCORD_USER_ID: "123456" })).toEqual({ url: ops, mentionId: null });
  });
});
