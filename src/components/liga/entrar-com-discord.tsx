"use client";

// Entrar com o Discord e voltar para a mesma página (o OAuth só começa no clique, como no resto do site). Serve ao
// visitante que votou e quer o nick na lista de quem quer jogar.

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import { BrandGlyph } from "@/components/loja/brand-glyph";
import { signInWithDiscordReturning } from "@/app/login/actions";

export function EntrarComDiscord({ pequeno = false, className }: { pequeno?: boolean; className?: string }) {
  const t = useTranslations("shell.enqueteLiga");
  const voltar = usePathname() || "/liga";
  return (
    <form action={signInWithDiscordReturning} className={className}>
      <input type="hidden" name="next" value={voltar} />
      <button type="submit" data-liga-entrar className={cn(plate({ kind: "ghost", small: pequeno }), "gap-2")}>
        <BrandGlyph brand="discord" size={pequeno ? 14 : 16} />
        {t("entrarDiscord")}
      </button>
    </form>
  );
}
