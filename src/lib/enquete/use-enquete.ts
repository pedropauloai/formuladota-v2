"use client";

// O estado da enquete da liga no navegador, o mesmo para o card da coluna direita e para a /liga: voto otimista
// (a tela muda no clique e volta se o servidor recusar), a lista pública de quem quer jogar e o pôr e tirar o nome.

import { useState, useTransition } from "react";
import { sairDaListaDaLiga, votarNaEnqueteLiga, type ErroDoVoto, type VotoResultado } from "@/actions/enquete";
import {
  aplicarVoto,
  entrarNaLista,
  sairDaLista,
  type EnqueteEstado,
  type QuemQuerJogar,
  type Resposta,
} from "./liga";

export interface EnqueteInicial {
  estado: EnqueteEstado;
  lista: QuemQuerJogar[];
  /** Quem vê está logado: o Sim dele, dado com o aviso na tela, entra na lista. */
  logado: boolean;
}

export interface Enquete extends EnqueteInicial {
  pendente: boolean;
  erro: ErroDoVoto | null;
  votar: (resposta: Resposta) => void;
  porNaLista: () => void;
  tirarDaLista: () => void;
}

export function useEnquete(inicial: EnqueteInicial): Enquete {
  const [estado, setEstado] = useState(inicial.estado);
  const [lista, setLista] = useState(inicial.lista);
  const [erro, setErro] = useState<ErroDoVoto | null>(null);
  const [pendente, startTransition] = useTransition();
  const { logado } = inicial;

  const aplicar = (otimista: EnqueteEstado, acao: () => Promise<VotoResultado>) => {
    const anterior = estado;
    setErro(null);
    setEstado(otimista);
    startTransition(async () => {
      const resultado = await acao();
      if (!resultado.ok) {
        setEstado(anterior);
        setErro(resultado.erro);
        return;
      }
      if (resultado.estado) setEstado(resultado.estado);
      setLista(resultado.lista);
    });
  };

  return {
    estado,
    lista,
    logado,
    pendente,
    erro,
    // Logado, o aviso da lista está sempre ao lado do botão: o Sim dele leva o aceite.
    votar: (resposta) => {
      if (pendente || estado.minha === resposta) return;
      aplicar(aplicarVoto(estado, resposta, logado), () => votarNaEnqueteLiga({ resposta, lista: logado }));
    },
    porNaLista: () => {
      if (pendente || !logado) return;
      aplicar(entrarNaLista(estado), () => votarNaEnqueteLiga({ resposta: "sim", lista: true }));
    },
    tirarDaLista: () => {
      if (pendente || !logado) return;
      aplicar(sairDaLista(estado), () => sairDaListaDaLiga());
    },
  };
}
