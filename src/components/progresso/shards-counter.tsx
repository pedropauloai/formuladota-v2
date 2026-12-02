// O saldo de Shards de quem está logado, compacto (ícone e número), com link para o /progresso. Fica no alto da
// coluna da direita, onde o cliente do Dota mostra os Shards (decisão do PPA de 01/12/2026). Isolado de
// propósito: a posição ainda pode mudar com os prints do cliente, e mudar é trocar onde ele é chamado.

import { useTranslations } from "next-intl";
import { Gem } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { panel } from "@/components/v2";
import { formatarNumero } from "@/lib/progresso/extrato";
import { cn } from "@/lib/utils";

export function ShardsCounter({ shards, className }: { shards: number; className?: string }) {
  const t = useTranslations("shell");
  const valor = formatarNumero(shards);
  return (
    <Link
      href="/progresso"
      aria-label={t("shardsAria", { valor })}
      data-shards={shards}
      className={cn(
        panel("neutral"),
        "inline-flex items-center gap-2 px-3 py-1.5 transition-colors hover:border-gold/50 focus-visible:outline-2 focus-visible:outline-gold",
        className
      )}
    >
      <Gem size={16} className="shrink-0 text-info" aria-hidden="true" />
      <span className="font-display-condensed text-[1.6rem] leading-none tabular-nums text-gold">{valor}</span>
    </Link>
  );
}
