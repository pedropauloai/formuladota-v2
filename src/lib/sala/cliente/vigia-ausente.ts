// O vigia do Ausente na sessão da sala (R25): a cada medida de quem fala (300 ms, a mesma do anel verde) lê a regra
// pura (ausencia.ts), mostra o aviso no último minuto e, nos 30 minutos sem a voz da pessoa, pede ao servidor a ida
// ao Ausente, uma vez. O navegador segue o destino pelo mesmo caminho do mover do dono (seguir-movido.ts).

import { contaAusencia, RelogioDeAusencia } from "../ausencia";
import type { SessaoSnapshot } from "./retrato";

/** O destino gravado vale 60 s no estado (R20): se a pessoa ainda está aqui depois disso, a contagem recomeça. */
const ESPERA_IDA_MS = 60_000;

export interface SessaoDoVigia {
  snap: () => SessaoSnapshot;
  set: (patch: Partial<SessaoSnapshot>) => void;
  /** Pede ao servidor a ida ao Ausente; verdadeiro quando o destino ficou gravado. */
  ir: () => Promise<boolean>;
  /** Pede o estado na hora: o destino gravado chega e o navegador troca de canal. */
  consultar: () => void;
}

export class VigiaDoAusente {
  private relogio: RelogioDeAusencia | null = null;
  private pediuEm: number | null = null;

  constructor(private readonly s: SessaoDoVigia) {}

  /** Entrou na sala: a contagem começa agora, no tempo que o servidor mandou. */
  ligar(agora: number, tempo: { ausenteMs: number; avisoMs: number }): void {
    this.relogio = new RelogioDeAusencia(agora, tempo.ausenteMs, tempo.avisoMs);
    this.pediuEm = null;
  }

  soltar(): void {
    this.relogio = null;
    this.pediuEm = null;
  }

  /** A cada medida de quem fala: o id da pessoa entre os que falam é a voz dela captada pelo microfone. */
  medir(agora: number, falando: string[]): void {
    const snap = this.s.snap();
    if (!this.relogio || snap.fase !== "na_sala") return;
    if (this.pediuEm !== null) {
      if (agora - this.pediuEm < ESPERA_IDA_MS) return;
      this.pediuEm = null;
      this.relogio.zerar(agora);
    }
    const eu = snap.estado?.eu;
    const sala = snap.estado?.sala;
    const conta = contaAusencia(sala ? { tipo: sala.tipo, modo: sala.modo, canal: sala.canal, ausente: sala.ausente } : null, eu?.papel ?? snap.papel);
    const r = this.relogio.ler({ agora, conta, falando: !!eu && falando.includes(eu.userId), mutado: snap.mutado, compartilhando: snap.compartilhando });
    const ausenteEm = r.fase === "aviso" ? Math.ceil(r.restaMs / 1000) : null;
    if (ausenteEm !== snap.ausenteEm) this.s.set({ ausenteEm });
    if (r.fase === "mover") void this.pedir(agora);
  }

  private async pedir(agora: number): Promise<void> {
    this.pediuEm = agora;
    // Sem o destino gravado (o Ausente não existe, a pessoa já não estava no canal), a contagem recomeça do zero.
    if (await this.s.ir()) return this.s.consultar();
    this.pediuEm = null;
    this.relogio?.zerar(Date.now());
  }
}
