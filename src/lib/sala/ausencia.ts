// Regra pura do Ausente (R25), o canal AFK do Discord: onde vale a contagem de 30 minutos sem voz e quando avisar e mover.

import { canaisDeTeste } from "./flag-chave";
import { canPublishVoice, effectiveRole } from "./papeis";
import type { MemberRole, RoomKind, VoiceMode } from "./tipos";

/** 30 minutos sem a voz da pessoa captada. */
export const AUSENTE_MS = 30 * 60_000;
/** O aviso aparece um minuto antes. */
export const AVISO_AUSENTE_MS = 60_000;
/** Menor tempo curto aceito no e2e: abaixo disso o aviso some antes de a tela mostrar. */
const TESTE_MIN_MS = 6_000;

export interface SalaDaAusencia {
  tipo: RoomKind;
  modo: VoiceMode;
  /** Canal da árvore (tem lugar na lista); a mentoria e a party não têm. */
  canal: boolean;
  /** O próprio Ausente. */
  ausente: boolean;
}

/** Só nos canais de voz da árvore, para quem tem voz ali: a plateia do palco assiste calada, e mentoria e party são sessões pagas. */
export function contaAusencia(sala: SalaDaAusencia | null, papel: MemberRole | null): boolean {
  if (!sala || !papel || sala.tipo !== "palco" || !sala.canal || sala.ausente) return false;
  return canPublishVoice(effectiveRole(papel, sala.tipo, sala.modo));
}

export type Ausencia = { fase: "fora" } | { fase: "contando" } | { fase: "aviso"; restaMs: number } | { fase: "mover" };

export interface Leitura {
  agora: number;
  /** A regra vale para esta pessoa nesta sala (contaAusencia). */
  conta: boolean;
  /** A voz da própria pessoa está sendo captada agora (o anel verde dela aceso). */
  falando: boolean;
  /** Mudo não capta: conta como calado, como no Discord. */
  mutado: boolean;
  /** Quem compartilha a tela não sai: a tela no ar segura a contagem. */
  compartilhando: boolean;
}

export class RelogioDeAusencia {
  private desde: number;

  constructor(
    agora: number,
    private readonly limiteMs = AUSENTE_MS,
    private readonly avisoMs = AVISO_AUSENTE_MS
  ) {
    this.desde = agora;
  }

  /** Recomeça a contagem (o pedido de ir ao Ausente falhou ou não levou a pessoa). */
  zerar(agora: number): void {
    this.desde = agora;
  }

  ler(l: Leitura): Ausencia {
    if (!l.conta || (l.falando && !l.mutado) || l.compartilhando) {
      this.desde = l.agora;
      return l.conta ? { fase: "contando" } : { fase: "fora" };
    }
    const calado = l.agora - this.desde;
    if (calado >= this.limiteMs) return { fase: "mover" };
    if (calado >= this.limiteMs - this.avisoMs) return { fase: "aviso", restaMs: this.limiteMs - calado };
    return { fase: "contando" };
  }
}

/** Produção fica nos 30 minutos: só o servidor local do e2e aceita SALA_AUSENTE_MS, com o aviso no último terço. */
export function tempoDeAusencia(env: { NODE_ENV?: string; SALA_FLAG_KEY?: string; SALA_AUSENTE_MS?: string }): { ausenteMs: number; avisoMs: number } {
  const curto = Number(env.SALA_AUSENTE_MS);
  const ausenteMs = canaisDeTeste(env) && Number.isInteger(curto) && curto >= TESTE_MIN_MS && curto <= AUSENTE_MS ? curto : AUSENTE_MS;
  return { ausenteMs, avisoMs: Math.min(AVISO_AUSENTE_MS, Math.floor(ausenteMs / 3)) };
}
