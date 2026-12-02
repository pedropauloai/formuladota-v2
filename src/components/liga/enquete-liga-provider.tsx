"use client";

// A enquete da /liga num estado só: o painel de voto da primeira dobra e a lista de quem quer jogar mais abaixo
// leem e mudam o mesmo voto. Sem a enquete (flag desligada ou banco fora), o contexto fica vazio e eles somem.

import { createContext, useContext, type ReactNode } from "react";
import { useEnquete, type Enquete, type EnqueteInicial } from "@/lib/enquete/use-enquete";

const Contexto = createContext<Enquete | null>(null);

export function EnqueteLigaProvider({ inicial, children }: { inicial: EnqueteInicial; children: ReactNode }) {
  const enquete = useEnquete(inicial);
  return <Contexto.Provider value={enquete}>{children}</Contexto.Provider>;
}

/** A enquete da página, ou null quando ela está fechada. */
export function useEnqueteDaPagina(): Enquete | null {
  return useContext(Contexto);
}
