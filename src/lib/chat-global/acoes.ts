// O que cada um faz numa mensagem do chat global (botão direito e botões do mouse): todos copiam o texto e veem o
// perfil; quem está logado denuncia a mensagem de outra pessoa; o admin apaga qualquer uma e silencia quem não é ele.
// Quem decide de verdade é o servidor (o banco recusa silenciar admin).

export type AcaoGlobal = "copiar" | "perfil" | "apagar" | "silenciar" | "denunciar";

export function acoesDaMensagemGlobal(m: { eu: string | null; souAdmin: boolean; autor: string }): AcaoGlobal[] {
  const out: AcaoGlobal[] = ["copiar", "perfil"];
  if (m.souAdmin) out.push("apagar");
  if (m.souAdmin && m.autor !== m.eu) out.push("silenciar");
  if (m.eu && m.autor !== m.eu) out.push("denunciar");
  return out;
}
