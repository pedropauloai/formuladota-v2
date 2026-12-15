import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientShell } from "@/components/client-shell/shell";
import { tracadoPreviewEnabled } from "./guard";
import { TracadoPreview } from "./tracado-preview";

export const metadata: Metadata = { title: "Moldura Traçado (prévia local)", robots: { index: false, follow: false } };

export default async function MolduraPreviaPage() {
  if (!tracadoPreviewEnabled(process.env.NODE_ENV, process.env.FD_PREVIA_TRACADO, process.env.NEXT_PUBLIC_SUPABASE_URL)) {
    notFound();
  }

  return (
    <ClientShell currentRoute="/planos" hideLeftSidebar hideRightSidebar hideBottomBar>
      <TracadoPreview />
    </ClientShell>
  );
}
