// /termos: os termos da compra, com a identificação de quem vende (decreto 7.962/2013). Só em português, porque
// a venda segue a lei brasileira. Pública, sem login.

import type { Metadata } from "next";
import { pagePreview } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { ClientShell } from "@/components/client-shell/shell";
import { LegalDocument } from "@/components/legal/legal-document";
import { TERMOS } from "@/lib/legal/termos";

export const metadata: Metadata = pagePreview({
  title: "Termos da compra | FORMULADOTA",
  description: "Quem vende, preço, saldo de partidas, fila, Shards, Battlepass, arrependimento e reembolso.",
  path: "/termos",
});

export default function TermosPage() {
  return (
    <ClientShell currentRoute="/termos" hideRightSidebar>
      <div className={cn(v2Page, "relative isolate mx-auto w-full max-w-6xl overflow-x-clip px-4 py-6 md:px-8 md:py-10")}>
        <LegalDocument doc={TERMOS} other={{ href: "/privacidade", label: "Política de privacidade" }} />
      </div>
    </ClientShell>
  );
}
