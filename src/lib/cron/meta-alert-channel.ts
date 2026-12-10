import type { SalesChannel } from "@/lib/loja/sales-channel";

type Env = Record<string, string | undefined>;
const META_ALERT_TASKS = new Set(["meta", "meta-7000", "meta-7000-build", "meta-herois"]);

export function isMetaAlertTask(task: string): boolean {
  return META_ALERT_TASKS.has(task);
}

/** Configure um webhook de um canal privado de operações. Nunca recorre ao de vendas. */
export function metaAlertChannel(isTest: boolean, env: Env = process.env): SalesChannel | null {
  if (isTest || !env.META_OPS_DISCORD_WEBHOOK_URL) return null;
  try {
    const url = new URL(env.META_OPS_DISCORD_WEBHOOK_URL);
    if (url.origin !== "https://discord.com" || url.username || url.password ||
      !/^\/api\/webhooks\/\d+\/[\w-]+$/.test(url.pathname) || url.search || url.hash) return null;
    const sameAsSales = [env.SALES_DISCORD_WEBHOOK_URL, env.SALES_DISCORD_TEST_WEBHOOK_URL]
      .some((value) => value?.includes(url.pathname));
    return sameAsSales ? null : { url: url.href, mentionId: null };
  } catch {
    return null;
  }
}
