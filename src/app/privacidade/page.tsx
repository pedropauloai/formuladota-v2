// /privacidade: a política de privacidade (LGPD), com o que o site guarda, para quê, com quem e por quanto tempo.
// Só em português, porque segue a lei brasileira. Pública, sem login.

import type { Metadata } from "next";
import { pagePreview } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { LegalDocument } from "@/components/legal/legal-document";
import { PRIVACIDADE } from "@/lib/legal/privacidade";

export const metadata: Metadata = pagePreview({
  title: "Política de privacidade | FORMULADOTA",
  description: "O que o FORMULADOTA guarda sobre você, para quê, com quem compartilha e os seus direitos.",
  path: "/privacidade",
});

export default function PrivacidadePage() {
  return (
    <ClientShell currentRoute="/privacidade" hideRightSidebar>
      <div className={cn(v2Page, "relative isolate mx-auto w-full max-w-6xl overflow-x-clip px-4 py-6 md:px-8 md:py-10")}>
        <LegalDocument doc={PRIVACIDADE} other={{ href: "/termos", label: "Termos da compra" }} />
      </div>
    </ClientShell>
  );
}
