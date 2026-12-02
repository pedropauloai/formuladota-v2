"use client";

// Os formatos de número da linha do tempo no idioma de quem vê: inteiro (28.777), curto no eixo (28 mil) e com
// sinal na diferença (+1.046).

import { useMemo } from "react";
import { useLocale } from "next-intl";

export interface NumberFormats {
  full: (n: number) => string;
  /** Uma casa depois da vírgula (4,1). */
  decimal: (n: number) => string;
  compact: (n: number) => string;
  signed: (n: number) => string;
  signedCompact: (n: number) => string;
}

/** Os formatos de um idioma, fora do React (a dica de acontecimento e os testes usam direto). */
export function numberFormats(locale: string): NumberFormats {
  const full = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const signed = new Intl.NumberFormat(locale, { maximumFractionDigits: 0, signDisplay: "exceptZero" });
  const signedCompact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1, signDisplay: "exceptZero" });
  return {
    full: (n) => full.format(n),
    decimal: (n) => decimal.format(n),
    compact: (n) => compact.format(n),
    signed: (n) => signed.format(n),
    signedCompact: (n) => signedCompact.format(n),
  };
}

export function useNumberFormats(): NumberFormats {
  const locale = useLocale();
  return useMemo(() => numberFormats(locale), [locale]);
}
