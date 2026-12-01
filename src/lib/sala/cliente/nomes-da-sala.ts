// Os nomes e as fotos de quem aparece na sala (quem está nela e quem escreveu no chat), buscados em lote e
// guardados na sessão. A cada minuto a lista inteira é buscada de novo, para o nick que o admin corrigiu
// (pedido do PPA de 01/12/2026) chegar a todos sem recarregar a página; quem corrigiu vê na hora.

import type { Pessoa } from "../pessoas";
import type { Resposta } from "./acoes";

const RENOVA_MS = 60_000;
const LOTE = 60;

type Buscar = (ids: string[]) => Promise<Resposta<Record<string, Pessoa>>>;

export class NomesDaSala {
  private readonly pedidas = new Set<string>();
  private renovadosEm: number | null = null;

  constructor(
    private readonly buscar: Buscar,
    private readonly atuais: () => Record<string, Pessoa>,
    private readonly juntar: (novas: Record<string, Pessoa>) => void,
  ) {}

  /** Busca quem ainda não tem nome; passado um minuto da última busca geral, busca todos de novo. */
  async garantir(ids: string[], agora = Date.now()): Promise<void> {
    this.renovadosEm ??= agora;
    const renovar = agora - this.renovadosEm >= RENOVA_MS;
    const unicos = [...new Set(ids)];
    const conhecidos = this.atuais();
    const faltam = (renovar ? unicos : unicos.filter((id) => !(id in conhecidos) && !this.pedidas.has(id))).slice(0, LOTE);
    if (faltam.length === 0) return;
    if (renovar) this.renovadosEm = agora;
    faltam.forEach((id) => this.pedidas.add(id));
    const res = await this.buscar(faltam);
    if (res.ok) this.juntar(res.data);
    else faltam.forEach((id) => this.pedidas.delete(id));
  }

  /** O nome de uma pessoa, de novo e na hora. */
  async renovar(id: string): Promise<void> {
    const res = await this.buscar([id]);
    if (res.ok) this.juntar(res.data);
  }
}
