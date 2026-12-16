// Um documento legal do site (termos da compra ou privacidade) no Design 2.0: título, data da versão e as
// seções num painel, para ler sem distração. Desenhado no servidor.

import { ArrowRight, ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Panel, textLink } from "@/components/v2";
import { cn } from "@/lib/utils";
import type { LegalDoc, LegalLink } from "@/lib/legal/types";

function SectionLink({ link }: { link: LegalLink }) {
  const cls = cn(textLink, "inline-flex min-h-6 scroll-mb-20 items-center gap-1.5 sm:scroll-mb-36");
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noreferrer" className={cls}>
        {link.label}
        <ExternalLink size={14} aria-hidden="true" />
      </a>
    );
  }
  return (
    <Link href={link.href} className={cls}>
      {link.label}
      <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );
}

export function LegalDocument({ doc, other }: { doc: LegalDoc; other: LegalLink }) {
  return (
    <article className="mx-auto max-w-3xl space-y-6 pb-16 sm:pb-32">
      <header className="space-y-2">
        <h1 className="font-display-condensed text-[3rem] uppercase leading-[0.85] text-text-display md:text-[4rem]">{doc.title}</h1>
        <p className="font-body text-sm text-text-muted">Atualizado em {doc.updatedAt}</p>
      </header>
      <Panel className="space-y-7 p-6 md:p-8">
        {doc.sections.map((section) => (
          <section key={section.title} className="space-y-2.5">
            <h2 className="font-display text-lg font-bold uppercase tracking-[0.06em] text-text-display">{section.title}</h2>
            {section.paragraphs?.map((p) => (
              <p key={p} className="text-base leading-relaxed text-text-body">
                {p}
              </p>
            ))}
            {section.items && (
              <ul className="list-disc space-y-1.5 pl-5 text-base leading-relaxed text-text-body marker:text-gold">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {section.link && <SectionLink link={section.link} />}
          </section>
        ))}
      </Panel>
      <SectionLink link={other} />
    </article>
  );
}
