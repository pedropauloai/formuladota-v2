import { getItemById } from "@/lib/queries/items";

// Compras de reposição poluem a linha do tempo. Não use custo nem uma categoria
// genérica de consumíveis: Moon Shard, Aghanim e outros upgrades permanentes
// devem manter seu tempo de compra mesmo quando saem do inventário.
const ROUTINE_CONSUMABLES = new Set([
  "ward_observer", "ward_sentry", "ward_dispenser", "dust", "smoke_of_deceit",
  "tango", "tango_single", "flask", "clarity", "enchanted_mango", "greater_mango",
  "faerie_fire", "greater_faerie_fire", "famango", "great_famango", "greater_famango",
  "blood_grenade", "tpscroll",
]);

type TimedPurchase = { itemId: number; minute: number; second?: number };
const purchaseSecond = (item: TimedPurchase) => item.second ?? 60 * item.minute;

export function progressionItem(itemId:number) {
  const key=getItemById(itemId)?.name;
  return !key || !ROUTINE_CONSUMABLES.has(key);
}

export function splitBuildPurchases<T extends TimedPurchase>(purchases: readonly T[]) {
  const ordered = [...purchases].sort((a,b)=>purchaseSecond(a)-purchaseSecond(b));
  return {
    starting: ordered.filter(item=>purchaseSecond(item) <= 0),
    progression: ordered.filter(item=>purchaseSecond(item)>0 && progressionItem(item.itemId)),
  };
}
