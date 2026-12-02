// Fala com o Discord pela API REST com o token do bot: funciona com o bot do Railway fora do ar, e o canal do aviso
// da fila se escolhe no admin sem criar webhook novo.

import "server-only";

const API = "https://discord.com/api/v10";
const TEXTO = 0;

export type Envio = { ok: true; id: string } | { ok: false; erro: string };

export async function enviarAoCanal(canalId: string, conteudo: string, token: string): Promise<Envio> {
  try {
    const resposta = await fetch(`${API}/channels/${canalId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
      // Ninguém é marcado: o aviso chama, não acorda.
      body: JSON.stringify({ content: conteudo.slice(0, 1900), allowed_mentions: { parse: [] } }),
    });
    const corpo = (await resposta.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!resposta.ok || !corpo?.id) return { ok: false, erro: `HTTP ${resposta.status} ${corpo?.message ?? ""}`.trim() };
    return { ok: true, id: corpo.id };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}

/** Os canais de texto do servidor, para o admin escolher onde cai o aviso. Vazio quando não dá para ler. */
export async function canaisDeTexto(token: string | undefined, servidorId: string | undefined): Promise<{ id: string; nome: string }[]> {
  if (!token || !servidorId) return [];
  try {
    const resposta = await fetch(`${API}/guilds/${servidorId}/channels`, { headers: { Authorization: `Bot ${token}` }, cache: "no-store" });
    if (!resposta.ok) return [];
    const canais = (await resposta.json()) as { id: string; name: string; type: number; position?: number }[];
    return canais
      .filter((c) => c.type === TEXTO)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((c) => ({ id: c.id, nome: c.name }));
  } catch {
    return [];
  }
}
