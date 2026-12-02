"use client";

// O crédito que os termos do STRATZ pedem junto do dado deles, com o link da partida lá.

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function StratzCredit({ matchId, className }: { matchId: string; className?: string }) {
  const t = useTranslations("linhaTempo");
  return (
    <a
      href={`https://stratz.com/matches/${matchId}`}
      target="_blank"
      rel="noopener noreferrer"
      className={cn("font-body text-[0.72rem] text-text-faded underline-offset-2 hover:text-text-body hover:underline", className)}
    >
      {t("creditStratz")}
    </a>
  );
}
