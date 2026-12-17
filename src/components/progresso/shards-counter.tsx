// O saldo de Shards de quem está logado, compacto (ícone e número), na barra do topo ao lado dos jogadores online,
// como no cliente do Dota (decisão do PPA de 01/12/2026). O clique leva ao Progresso, que diz o que são e mostra o
// extrato.

import { useTranslations } from "next-intl";
import { ShardIcon } from "@/components/shards/shard-icon";
import { Link } from "@/i18n/navigation";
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
        "inline-flex h-8 items-center gap-1.5 rounded-md border border-gold/25 bg-gold/5 px-2.5 transition-colors hover:border-gold/60 hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-gold",
        className
      )}
    >
      <ShardIcon size={20} className="shrink-0" />
      <span className="font-display-condensed text-[1.3rem] leading-none tabular-nums text-gold">{valor}</span>
    </Link>
  );
}
