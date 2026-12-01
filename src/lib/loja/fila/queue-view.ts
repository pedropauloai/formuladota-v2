// A fila pública e, com login, a vez da pessoa e o pedido pendente, numa leitura só. Sem import de
// servidor: o servidor passa as leituras do banco, e o teste passa leituras falsas.

import type { MyPendingOrder, MyQueueEntry, PublicQueue, QueueSnapshot, QueueView } from "./model";

export interface QueueReaders {
  pendingOrder: (userId: string) => Promise<MyPendingOrder | null>;
  /** Concilia o pedido com o Mercado Pago (no máximo uma consulta a cada 3 s por pedido). */
  reconcile: (orderId: string) => Promise<string>;
  snapshot: () => Promise<QueueSnapshot>;
  publicQueue: (snapshot: QueueSnapshot) => Promise<PublicQueue>;
  myEntries: (userId: string, snapshot: QueueSnapshot) => Promise<MyQueueEntry[]>;
}

export async function loadQueueView(userId: string | null, read: QueueReaders): Promise<QueueView> {
  const open = userId ? await read.pendingOrder(userId) : null;
  // Concilia antes de ler a vez: a página que espera o Pix já mostra a posição.
  if (open) await read.reconcile(open.id);
  const snapshot = await read.snapshot();
  const [queue, entries] = await Promise.all([read.publicQueue(snapshot), userId ? read.myEntries(userId, snapshot) : null]);
  if (!userId || !entries) return { queue, mine: null };
  // Relido depois da vez: o webhook que paga no meio da leitura não deixa a posição e o Pix na tela juntos.
  const pending = open ? await read.pendingOrder(userId) : null;
  return { queue, mine: { entries, pending } };
}
