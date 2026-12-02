"use client";

// PROTÓTIPO: escolhe a direção pelo ?v= e põe a barra de troca por cima.

import type { Direcao } from "./amostra";
import { KIT_A } from "./a-reliquia/kit";
import { KIT_B } from "./b-essencia/kit";
import { KIT_C } from "./c-terreno/kit";
import { Alternador } from "./alternador";
import { Palco } from "./palco";

const KITS = { a: KIT_A, b: KIT_B, c: KIT_C } as const;
const NOMES: Record<Direcao, string> = { a: KIT_A.nome, b: KIT_B.nome, c: KIT_C.nome };

export function Prototipo({ direcao }: { direcao: Direcao }) {
  return (
    <>
      <Palco key={direcao} kit={KITS[direcao]} />
      <Alternador atual={direcao} nomes={NOMES} />
    </>
  );
}
