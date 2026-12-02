// A mensagem de quem não entra na fila da liga (suspenso ou banido). A trava de verdade é a policy da fila e a
// entrada do grupo no banco (migration 241); isto só diz o porquê antes de o banco recusar.

import "server-only";
import { lerExtratoDe, type Db } from "./dados";
import { bloqueioDaFila, mensagemBloqueioFila, situacaoAtual } from "./situacao";

const dataBr = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(d);

/** null quando pode entrar; a mensagem quando a conduta barra (inclusive banimento que veio pela Steam). */
export async function mensagemDeBloqueioNaFila(db: Db, userId: string): Promise<string | null> {
  const { data: bloqueado } = await db.rpc("conduta_eu_bloqueado");
  if (bloqueado !== true) return null;
  const bloqueio = bloqueioDaFila(situacaoAtual(await lerExtratoDe(db, userId, 100), new Date()));
  // Bloqueado por uma linha que não é desta conta (a mesma Steam numa conta antiga): a mensagem sem data.
  return mensagemBloqueioFila(bloqueio ?? { codigo: "banido" }, dataBr);
}
