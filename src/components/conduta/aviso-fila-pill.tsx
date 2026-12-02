// O aviso de fila quase cheia na barra de cima (spec, "Aviso de fila quase cheia"): quantos esperam e o atalho para
// entrar, enquanto o aviso vale (15 minutos, com a fila no mínimo). Quem decide se aparece é o servidor.

import { useTranslations } from "next-intl";
import { Swords } from "lucide-react";
import { Link } from "@/i18n/navigation";

export function AvisoFilaPill({ jogadores, total }: { jogadores: number; total: number }) {
  const t = useTranslations("condutaLiga");
  return (
    <Link
      href="/dashboard"
      className="flex items-center gap-2 rounded-md border border-gold/40 bg-gold/10 px-3 py-1 transition-colors hover:border-gold/70 hover:bg-gold/15"
      data-conduta-aviso-fila={jogadores}
    >
      <span className="relative flex size-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-75 motion-reduce:animate-none" />
        <span className="relative inline-flex size-2 rounded-full bg-gold" />
      </span>
      <Swords size={12} className="text-gold" aria-hidden="true" />
      <span className="font-display text-sm font-semibold text-gold">{t("avisoFila", { n: jogadores, total })}</span>
      <span className="font-display text-xs font-bold uppercase tracking-[0.12em] text-text-display">{t("avisoFilaEntrar")}</span>
    </Link>
  );
}
