import type { Metadata } from "next";
import Image from "next/image";
import { getLocale } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { Link } from "@/i18n/navigation";
import { v2Page } from "@/components/v2/plate";
import { cn } from "@/lib/utils";
import { ColecaoIdentidade } from "./colecao";
import { textos } from "./textos";
import styles from "./identidade.module.css";

async function textosDoIdioma() {
  const locale = await getLocale();
  return textos[isLocale(locale) ? locale : DEFAULT_LOCALE];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await textosDoIdioma();
  return { title: t.titulo + " · " + t.previa, robots: { index: false, follow: false } };
}

/** A prévia funciona deslogada e só manipula exemplos locais. */
export default async function PreviaIdentidadePage() {
  const t = await textosDoIdioma();
  return (
    <main className={cn(v2Page, styles.pagina)}>
      <div className={styles.container}>
        <header className={styles.cabecalho}>
          <Image src="/brand/logo-horizontal-white-topbar.webp" width={512} height={106} preload alt="FORMULADOTA" />
          <Link href="/planos" prefetch={false} className={styles.voltar}>
            <ChevronLeft size={15} aria-hidden />
            {t.voltar}
          </Link>
        </header>
        <div className={styles.titulo}>
          <p className={styles.sobretitulo}>{t.previa}</p>
          <h1>{t.titulo}</h1>
        </div>
        <ColecaoIdentidade t={t} />
      </div>
    </main>
  );
}
