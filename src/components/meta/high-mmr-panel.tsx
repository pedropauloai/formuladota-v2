import { getTranslations } from "next-intl/server";
import { getHighMmr } from "@/lib/dota/meta/high-mmr-server";
import type { PeriodInfo } from "@/lib/dota/meta/view";

export async function HighMmrPanel({ period }: { period: Pick<PeriodInfo, "kind" | "patch"> }) {
  // A coleta 7k+ soma o patch inteiro, não os últimos sete dias nem o fim do patch anterior.
  if (period.kind !== "patch" || !period.patch) return null;
  const [t, sample] = await Promise.all([
    getTranslations("meta.highMmr"),
    getHighMmr().catch(() => null),
  ]);
  if (!sample || sample.patch !== period.patch) return null;
  return (
    <details id="meta-7000" className="w-fit max-w-full scroll-mt-24 text-xs leading-relaxed text-text-muted">
      <summary className="cursor-pointer py-0.5" data-meta-7000-count={sample.total} data-meta-7000-role-sample={sample.withPositions ?? 0}>
        <span className="font-semibold text-text-body">{t("scope")}</span>{" · "}{t("matches", {count:sample.total})}
      </summary>
      <p className="max-w-xl py-1">{t("inlineNote")}</p>
    </details>
  );
}
