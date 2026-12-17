import { useTranslations } from "next-intl";
import { formatarNumero } from "@/lib/progresso/extrato";
import { formatPrice } from "@/lib/loja/money";
import { Price, plate } from "@/components/v2";
import type { Pacote } from "@/lib/loja/shards/pacotes";
import type { sugerirPacote } from "./sugestao";
import { ShardIcon } from "./shard-icon";
import styles from "./vitrine.module.css";

type Sugestao = ReturnType<typeof sugerirPacote>;

interface ComparadorProps {
  texto: string;
  sugestao: Sugestao;
  onChange: (texto: string) => void;
}

/** Simulação local: sem formulário, sem valor monetário na entrada e sem envio ao servidor. */
export function Comparador({ texto, sugestao, onChange }: ComparadorProps) {
  const t = useTranslations("shards");
  const resultado = sugestao.tipo === "pacote"
    ? t("matchPack", { count: formatarNumero(sugestao.pacote.shards), price: formatPrice(sugestao.pacote.precoCents) })
    : sugestao.tipo === "invalido" ? t("wholeNumber") : sugestao.tipo === "acima" ? t("overPack") : t("compareHint");
  return (
    <div className={styles.compare}>
      <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-semibold text-text-body">
        {t("compareLabel")}
        <input
          type="text" inputMode="numeric" autoComplete="off" maxLength={12} value={texto}
          aria-invalid={sugestao.tipo === "invalido"} aria-describedby="shards-resultado"
          onChange={(event) => onChange(event.currentTarget.value)}
          className="h-10 min-w-0 rounded-sm border border-gold-muted bg-bg-deep px-3 text-base tabular-nums text-text-display focus:border-gold focus:outline-1 focus:outline-gold"
        />
      </label>
      <p role="status" id="shards-resultado" className="text-sm text-text-body">{resultado}</p>
    </div>
  );
}

/** O bônus já faz parte do total. O relevo é decorativo; preço e quantidade sempre vêm do catálogo. */
export function GravuraDoPacote({ pacote, grau }: { pacote: Pacote; grau: number }) {
  const t = useTranslations("shards");
  return (
    <div className={styles.art}>
      <span className={styles.emblem} data-grau={grau} aria-hidden="true">
        <svg viewBox="0 0 200 120" className={styles.seal} fill="none" stroke="currentColor">
          <circle cx="100" cy="60" r="50" strokeDasharray="66 9 3 .54" />
          <circle cx="100" cy="60" r="46" strokeDasharray=".65 4.15" strokeWidth="3" />
          <path d="M1 60h50m98 0h50M27 60l5-5 5 5-5 5zM163 60l5-5 5 5-5 5zM87 8l13-5 13 5m-26 104 13 5 13-5" />
        </svg>
        <ShardIcon size={100} className={styles.crystal} />
      </span>
      <span className={styles.count}>
        <strong className="font-display-condensed leading-none tabular-nums text-gold-cream">{formatarNumero(pacote.shards)}</strong>
        <span className="text-sm font-semibold uppercase tracking-[.14em] text-text-body">Shards</span>
      </span>
      <div className={styles.priceRow}>
        <Price cents={pacote.precoCents} className="text-[2rem]" />
        {pacote.bonusPct > 0 && <span className={plate({ kind: "tag", tone: "gold" })}>{t("includedBonus", { pct: pacote.bonusPct })}</span>}
      </div>
    </div>
  );
}
