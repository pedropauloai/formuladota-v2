// O texto do aviso ao PPA quando alguém pede a análise na live (o mesmo canal do aviso de venda). Regra pura: o envio
// fica em live-aviso.ts.

export interface AvisoDoPedido {
  nome: string;
  dotaMatchId: number;
  heroi: string | null;
  vitoria: boolean | null;
  nota: string | null;
}

// Nome e linha vão como texto: nada de formatação nem menção injetada (o mesmo cuidado do aviso do Battlepass).
const seguro = (texto: string): string => texto.replace(/([`*_~|>@\\])/g, "\\$1");

export function textoDoPedido({ nome, dotaMatchId, heroi, vitoria, nota }: AvisoDoPedido): string {
  const resultado = vitoria === null ? null : vitoria ? "vitória" : "derrota";
  const detalhe = [heroi, resultado].filter(Boolean).join(", ");
  const partida = `${seguro(nome)} pediu a análise da partida ${dotaMatchId}${detalhe ? ` (${detalhe})` : ""}`;
  return nota ? `${partida}: "${seguro(nota)}"` : `${partida}.`;
}
