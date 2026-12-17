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
        <svg viewBox="0 0 270 120" className={styles.encaixe} fill="none" stroke="currentColor">
          <path d="M13 32 30 15h56l10-8h78l10 8h56l17 17v54l-17 17h-56l-10 8H96l-10-8H30L13 86Z" opacity=".52" />
          <path d="M25 43V36l11-11h44m110 0h44l11 11v7M25 76v7l11 11h44m110 0h44l11-11v-7" opacity=".78" />
          <path d="M57 59h23m110 0h23m-86 42h16" opacity=".75" />
          <path d="m56 59-4-4-4 4 4 4Zm166 0-4-4-4 4 4 4Z" />
          <path d="M68 94h134m-112 6h90" opacity=".18" />
        </svg>
        <svg viewBox="0 0 148 104" className={styles.fragmentos} aria-hidden="true">
          <g className={styles.fragmentsInner}>
            <path fill="var(--color-gold)" d="m34 59 21 9 4 22-18-8-8-12Z" />
            <path fill="var(--color-gold-cream)" d="m34 59 14 12 11 19-18-8-8-12Z" />
            <path fill="var(--color-brand-text)" d="m41 82 7-11 11 19Z" />
            <path fill="var(--color-gold)" d="m116 59-21 10-4 23 17-8 9-14Z" />
            <path fill="var(--color-gold-bright)" d="m116 59-14 11-11 22 17-8 9-14Z" />
            <path fill="var(--color-brand-text)" d="m108 84-6-14-11 22Z" />
          </g>
          <g className={styles.fragmentsOuter}>
            <path fill="var(--color-gold)" d="m19 39 15 15 2 23-13-11-6-14Z" />
            <path fill="var(--color-gold-bright)" d="m19 39 5 19 12 19-13-11-6-14Z" />
            <path fill="var(--color-brand-text)" d="m24 58 10-4 2 23Z" />
            <path fill="var(--color-gold)" d="m131 39-15 15-2 23 13-11 6-14Z" />
            <path fill="var(--color-gold-bright)" d="m131 39-5 19-12 19 13-11 6-14Z" />
            <path fill="var(--color-brand-text)" d="m126 58-10-4-2 23Z" />
          </g>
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
