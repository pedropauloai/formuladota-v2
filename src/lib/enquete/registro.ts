// O registro da enquete para o admin, em regra pura (testada em registro.test.ts): quem votou pela conta, com a
// resposta, a data e se está na lista pública, e quantos votaram sem conta. A leitura do banco fica em
// src/app/admin/enquetes/page.tsx, pela chave de serviço, depois de conferir o admin.

import { isResposta, type Resposta } from "./liga";

export interface LinhaDoRegistro {
  voter_key: string;
  user_id: string | null;
  answer: string;
  created_at: string;
  updated_at: string;
  lista_publica_em: string | null;
}

export interface VotoDeConta {
  /** null quando a conta foi apagada (o voto continua contando). */
  userId: string | null;
  resposta: Resposta;
  /** A data da resposta que vale (a última troca). */
  em: string;
  naLista: boolean;
}

export interface Registro {
  contas: VotoDeConta[];
  semConta: Record<Resposta, number>;
  total: Record<Resposta, number>;
}

const ZERO = (): Record<Resposta, number> => ({ sim: 0, talvez: 0, nao: 0 });

export function montarRegistro(linhas: LinhaDoRegistro[]): Registro {
  const contas: VotoDeConta[] = [];
  const semConta = ZERO();
  const total = ZERO();
  for (const linha of linhas) {
    if (!isResposta(linha.answer)) continue;
    total[linha.answer] += 1;
    if (linha.voter_key.startsWith("u:")) {
      contas.push({
        userId: linha.user_id,
        resposta: linha.answer,
        em: linha.updated_at,
        naLista: linha.answer === "sim" && linha.lista_publica_em !== null,
      });
    } else {
      semConta[linha.answer] += 1;
    }
  }
  contas.sort((a, b) => b.em.localeCompare(a.em));
  return { contas, semConta, total };
}
