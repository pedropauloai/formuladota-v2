// A foto que a conta guarda da Steam (steam_links.avatar_url), a que o site mostra em todo lugar: a da
// Steam, menos na conta do PPA, que mostra o retrato da página da fila (pedido dele de 01/12/2026: "É só a
// minha foto mesmo que eu quero que você mude, não é a foto de todos"). Para os outros vale a regra de
// 12/06/2026: com a Steam vinculada, a foto vem da Steam.

import { OWNER } from "@/lib/loja/owner";

export function avatarDaConta(steamAvatar: string | null, isOwner: boolean): string | null {
  return isOwner ? OWNER.accountAvatarUrl : steamAvatar;
}
