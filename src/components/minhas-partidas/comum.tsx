// Peças pequenas de Minhas partidas e do relatório: o retrato do herói com a dica de mouse e os números no formato
// de quem lê (taxa em porcentagem, nota com duas casas, duração em mm:ss, data no fuso de Brasília). Servem em servidor e cliente.

import Image from "next/image";
import { cn } from "@/lib/utils";
import { getHeroById } from "@/lib/queries/heroes";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";

const TAMANHOS = { sm: [48, 27], card: [64, 36], md: [84, 47], lg: [160, 90] } as const;

export function HeroiRetrato({ heroId, tamanho = "sm", className }: { heroId: number; tamanho?: keyof typeof TAMANHOS; className?: string }) {
  const hero = getHeroById(heroId);
  const [w, h] = TAMANHOS[tamanho];
  if (!hero) return <span aria-hidden="true" className={cn("block shrink-0 rounded-sm bg-bg-elevated", className)} style={{ width: w, height: h }} />;
  return (
    <span {...dicaHeroi(heroId, { focavel: false })} className={cn("block shrink-0 rounded-sm", className)}>
      <Image src={hero.image_full} alt="" width={w} height={h} unoptimized className="rounded-sm object-cover" style={{ width: w, height: h }} />
    </span>
  );
}

export function nomeDoHeroiNa(heroId: number, locale: string): string {
  const hero = getHeroById(heroId);
  if (!hero) return `#${heroId}`;
  return locale === "pt" ? hero.name_pt : hero.name_en;
}

export const pct = (taxa: number | null): string => (taxa === null ? "-" : `${Math.round(taxa * 100)}%`);

export function notaTexto(nota: number | null, locale: string): string {
  return nota === null ? "-" : nota.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function inteiro(n: number | null, locale: string): string {
  return n === null ? "-" : Math.round(n).toLocaleString(locale);
}

/** Duração em mm:ss, como a lista do /partidas e o histórico do perfil; sem duração, "-". */
export function duracaoTexto(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos <= 0) return "-";
  const s = Math.round(segundos);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const LOCALES: Record<string, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };

export function dataCurta(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(LOCALES[locale] ?? "pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

export function diaMes(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(LOCALES[locale] ?? "pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

export function hora(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(LOCALES[locale] ?? "pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

/** Título de seção no Design 2.0: Teko em caixa alta. */
export const TITULO_SECAO = "font-display-condensed text-[1.9rem] uppercase leading-none text-text-display";
