import { isOpenDotaPending } from "../opendota-fetch";
import type { HighMmrMatch, HighMmrState } from "./high-mmr";

type Pending = HighMmrState["pending"][number];

/** Classifica IDs do snapshot, sem contar repetições nem confundir admissão com persistência. */
export function countDiscovery(live: readonly Pending[], queuedBefore: ReadonlySet<string>, archived: ReadonlySet<string>) {
  const ids = new Set(live.map(p => p.id));
  const counts = {elegiveis_unicos: ids.size, ja_arquivados: 0, ja_na_fila: 0, novos_candidatos: 0};
  for (const id of ids) {
    if (archived.has(id)) counts.ja_arquivados++;
    else if (queuedBefore.has(id)) counts.ja_na_fila++;
    else counts.novos_candidatos++;
  }
  return counts;
}

/** Preserva a ordem e as datas de retentativa; conta as causas sem registrar IDs ou erros brutos. */
export async function settleDetails(
  queue: Map<string, Pending>,
  batch: Pending[],
  seconds: number,
  lookup: (candidate: Pending) => Promise<HighMmrMatch | null>,
) {
  const results = await Promise.allSettled(batch.map(async p => lookup(p)));
  const complete: HighMmrMatch[] = [];
  const diagnostics = {consultadas: batch.length, confirmadas: 0, nao_prontas: 0, sem_resultado_valido: 0, falhas: 0};
  batch.forEach((p, i) => {
    const result = results[i];
    queue.delete(p.id);
    if (result?.status === "fulfilled" && result.value) {
      complete.push(result.value);
      diagnostics.confirmadas++;
      return;
    }
    if (result?.status === "fulfilled") diagnostics.sem_resultado_valido++;
    else if (result?.status === "rejected" && isOpenDotaPending(result.reason)) diagnostics.nao_prontas++;
    else diagnostics.falhas++;
    queue.set(p.id, {...p, attempted: seconds});
  });
  return { complete, diagnostics };
}
