import type { Metadata } from "next";
import Link from "next/link";
import { ACTIVATION_PATH } from "@/lib/overlay/device-license";
import { getCurrentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ativar FORMULADOTA Overlay",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const messages: Readonly<Record<string, string>> = {
  pronto: "Autorizado. Volte ao aplicativo para concluir a ativação.",
  codigo: "Código inválido, expirado ou já usado. Confira o código que aparece no aplicativo.",
  assinatura: "Para ativar o overlay, você precisa de um Battle Pass ativo.",
  limite: "Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.",
  erro: "Não foi possível ativar agora. Tente de novo daqui a pouco.",
};

export default async function AtivarOverlay({ searchParams }: { searchParams: Promise<{ estado?: string | string[] }> }) {
  const user = await getCurrentUser();
  const { estado } = await searchParams;
  const message = typeof estado === "string" && Object.hasOwn(messages, estado) ? messages[estado] : undefined;
  return (
    <main className="mx-auto max-w-lg px-5 py-14">
      <h1 className="mb-4 text-3xl font-bold">Ativar FORMULADOTA Overlay</h1>
      <p className="mb-5">Vincule o aplicativo Windows ao Battle Pass da sua conta. Use apenas o código mostrado no seu próprio PC.</p>
      {user && message ? <p role="status" className="mb-5 rounded border p-3">{message}</p> : null}
      {!user ? (
        <Link className="underline" href={"/login?next=" + encodeURIComponent(ACTIVATION_PATH)}>Entrar na minha conta</Link>
      ) : estado !== "pronto" ? (
        <form className="grid gap-4" method="post" action="/api/overlay/license/approve" autoComplete="off">
          <label className="grid gap-2">
            Código do aplicativo
            <input className="rounded border bg-transparent px-3 py-2 uppercase" name="codigo" required maxLength={16} autoCapitalize="characters" spellCheck={false} placeholder="ABCDE-FGHIJ" />
          </label>
          <label className="flex items-start gap-2">
            <input className="mt-1" type="checkbox" name="confirmar" value="sim" required />
            <span>Quero vincular este computador. Ao concluir, uma ativação anterior nesta conta será substituída.</span>
          </label>
          <button type="submit" className="rounded bg-red-700 px-4 py-2 font-bold text-white">Autorizar este computador</button>
        </form>
      ) : null}
    </main>
  );
}
