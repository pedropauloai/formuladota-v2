import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, Frame, Image, Palette } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { HexBadge, lift, panel, textLink, v2Page } from "@/components/v2";
import { CARD_TITLE, SECTION_LEAD, SECTION_TITLE } from "@/components/battlepass/layout";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cosmeticPreview");
  return { title: `${t("title")} | FORMULADOTA`, description: t("lead"), robots: { index: false, follow: false } };
}

// As demonstrações são aprovações visuais. Sem sessão, catálogo ou ações de compra/equipar nesta rota.
export default async function PreviaCosmeticosPage() {
  const t = await getTranslations("cosmeticPreview");
  const locale = await getLocale();
  const demos = [
    { id: "frame", href: "/planos/moldura-previa", Icon: Frame, title: t("frameTitle"), detail: t("frameDetail"), staticPt: false },
    { id: "identity", href: "/planos/previa-identidade", Icon: Palette, title: t("identityTitle"), detail: t("identityDetail"), staticPt: false },
    { id: "backgrounds", href: "/planos/previa-fundos.html", Icon: Image, title: t("backgroundTitle"), detail: t("backgroundDetail"), staticPt: true },
  ] as const;
  const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text-display";
  const tile = cn(panel("neutral"), lift(), "flex h-full min-w-0 items-start gap-3 p-4 text-start sm:gap-4 sm:p-5", focus);
  return (
    <main className={cn(v2Page, "min-h-screen px-4 py-6 sm:px-8 sm:py-10")} aria-labelledby="previa-cosmeticos-titulo">
      <div className="mx-auto max-w-5xl space-y-6">
        <Link href="/planos" prefetch={false} className={cn(textLink, "inline-flex min-h-11 items-center gap-2", focus)}>
          <ArrowLeft size={16} className="shrink-0" aria-hidden="true" />
          {t("back")}
        </Link>
        <header className="space-y-3">
          <p className="font-display text-xs font-bold tracking-[0.14em] text-gold">FORMULADOTA</p>
          <h1 id="previa-cosmeticos-titulo" className={SECTION_TITLE}>{t("title")}</h1>
          <p className={SECTION_LEAD}>{t("lead")}</p>
        </header>
        <ul className="grid gap-3 lg:grid-cols-3">
          {demos.map(({ id, href, title, detail, Icon, staticPt }) => {
            const heading = `previa-${id}`;
            const contents = (
              <>
                <HexBadge size={38} className="shrink-0">
                  <Icon size={18} className="text-gold" aria-hidden="true" />
                </HexBadge>
                <div className="min-w-0 space-y-2">
                  <h2 id={heading} className={CARD_TITLE}>{title}</h2>
                  <p className="font-body text-sm leading-relaxed text-text-body">{detail}</p>
                  {staticPt && locale !== "pt" && <p className="font-body text-xs text-text-muted">{t("portuguese")}</p>}
                </div>
                <ArrowRight size={16} className="ms-auto shrink-0 text-text-muted" aria-hidden="true" />
              </>
            );
            return (
              <li key={id}>
                {/* HTML estático: /plans e /planes não passam pelo rewrite dos aliases do Next. */}
                {staticPt
                  ? <a href={href} hrefLang="pt-BR" className={tile} aria-labelledby={heading}>{contents}</a>
                  : <Link href={href} prefetch={false} className={tile} aria-labelledby={heading}>{contents}</Link>}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
