// O que espera o PPA agora, na ordem em que custa dinheiro: venda que ele pode não ter visto, pedido
// pago sem entrega, partidas devidas na fila, sessão marcada e Pix aberto. Só entra o que tem número.

import { contagem } from "./periodo";
import type { Operacao } from "./tipos";

export interface Pendencia {
  chave: "sem_aviso" | "sem_entrega" | "fila" | "agenda" | "pix_aberto";
  texto: string;
  href: string;
  /** "acao": precisa do PPA; "info": compromisso marcado ou dinheiro a caminho. */
  tom: "acao" | "info";
}

const DIA_HORA = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

export function pendenciasDe(op: Operacao): Pendencia[] {
  const itens: Pendencia[] = [];
  const { sem_aviso, sem_entrega, pix_aberto } = op.pendencias;
  if (sem_aviso > 0) {
    const texto = `${contagem(sem_aviso, "venda", "vendas")} sem o aviso entregue a você`;
    itens.push({ chave: "sem_aviso", texto, href: "/admin/loja", tom: "acao" });
  }
  if (sem_entrega > 0) {
    const texto = `${contagem(sem_entrega, "pedido pago", "pedidos pagos")} sem entrega marcada`;
    itens.push({ chave: "sem_entrega", texto, href: "/admin/loja", tom: "acao" });
  }
  if (op.fila.partidas > 0) {
    const pessoas = contagem(op.fila.pessoas, "pessoa", "pessoas");
    const texto = `${pessoas} na fila com ${contagem(op.fila.partidas, "partida", "partidas")} a jogar`;
    itens.push({ chave: "fila", texto, href: "/admin/loja/fila", tom: "info" });
  }
  if (op.agenda.proximas > 0 && op.agenda.proxima_em) {
    const proxima = DIA_HORA.format(new Date(op.agenda.proxima_em));
    const texto = `${contagem(op.agenda.proximas, "sessão marcada", "sessões marcadas")}, a próxima ${proxima}`;
    itens.push({ chave: "agenda", texto, href: "/admin/loja/agenda", tom: "info" });
  }
  if (pix_aberto > 0) {
    const texto = `${contagem(pix_aberto, "Pix", "Pix")} esperando pagamento`;
    itens.push({ chave: "pix_aberto", texto, href: "/admin/loja/compras?aba=pedidos&status=pendente", tom: "info" });
  }
  return itens;
}
