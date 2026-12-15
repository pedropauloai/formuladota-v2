import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { textLink } from "@/components/v2";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export async function AtalhoCosmeticos() {
  const t = await getTranslations("cosmeticPreview");
  return (
    <Link
      href="/planos/previa-cosmeticos"
      prefetch={false}
      className={cn(textLink, "inline-flex min-h-11 max-w-full items-center gap-2 break-words text-start focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text-display")}
    >
      {t("shortcut")}
      <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
    </Link>
  );
}
