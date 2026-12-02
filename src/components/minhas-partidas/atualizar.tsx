"use client";

// Quando a página abre com a lista vencida (ou ranked chegando), busca na hora na OpenDota e recarrega a página com o
// que voltou. Uma vez por visita; a página já mostrou o que estava guardado enquanto isso.

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { atualizarMinhasPartidas } from "@/app/minhas-partidas/actions";

export function AtualizarPartidas({ precisa, buscando }: { precisa: boolean; buscando: string }) {
  const router = useRouter();
  const [, start] = useTransition();
  const feito = useRef(false);
  const [estado, setEstado] = useState<"parado" | "buscando" | "pronto">(precisa ? "buscando" : "parado");

  useEffect(() => {
    if (!precisa || feito.current) return;
    feito.current = true;
    start(async () => {
      await atualizarMinhasPartidas();
      setEstado("pronto");
      router.refresh();
    });
  }, [precisa, router]);

  if (estado === "parado") return null;
  return (
    <p aria-live="polite" data-atualizacao={estado} className="font-body text-sm text-text-muted">
      {estado === "buscando" ? buscando : null}
    </p>
  );
}
