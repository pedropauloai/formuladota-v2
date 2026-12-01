// A barra pequena, só do admin, que troca a aba Gráficos entre a de hoje e as três versões da linha do tempo.

import { useTranslations } from "next-intl";
import { FlaskConical } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { plate } from "@/components/v2";
import { LAB_VARIANTS, type LabVariant } from "@/lib/dota/timeline/lab";
import { cn } from "@/lib/utils";

export function LabSwitch({ matchId, active }: { matchId: string; active: LabVariant | null }) {
  const t = useTranslations("linhaTempo");
  const base = `/partida/historico/${matchId}`;
  const options: { key: string; href: string; label: string; on: boolean }[] = [
    { key: "hoje", href: base, label: t("labToday"), on: active === null },
    ...LAB_VARIANTS.map((v) => ({ key: v, href: `${base}?linha=${v}`, label: t(`lab.${v}`), on: active === v })),
  ];
  return (
    <nav aria-label={t("labAria")} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 flex items-center gap-1.5 font-display text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-gold">
        <FlaskConical size={13} aria-hidden="true" />
        {t("labTitle")}
      </span>
      {options.map((o) => (
        <Link key={o.key} href={o.href} scroll={false} aria-current={o.on ? "page" : undefined} className={cn(plate({ kind: "tab" }), "min-h-7 px-2.5 text-[0.9rem]")}>
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
