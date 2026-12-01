// Pix que chegou fora da loja (decisão 31 de docs/loja/fila-da-party.md): o PPA registra na mesa da fila, e
// party_fila_registrar_pix_fora (migration 210) grava um pedido pago com o jeito de pagamento pix_fora e a
// origem em details. Aqui ficam as regras sem banco: o valor digitado em reais, as partidas que esse valor
// paga na loja, o rótulo do jeito de pagamento e a data aceita, as mesmas da função do banco.

import { parseVolumePrice, unitCentsFor } from "./pricing";

export const PIX_FORA = "pix_fora";

// doacao (migration 213): doação que o PPA converte em saldo, pela regra da loja, para ficar registrado o que a pessoa jogou.
export const PIX_FORA_ORIGENS = ["livepix", "pix", "doacao", "outro"] as const;
export type PixForaOrigem = (typeof PIX_FORA_ORIGENS)[number];

export const PIX_FORA_ORIGEM_ROTULO: Record<PixForaOrigem, string> = { livepix: "LivePix", pix: "Pix direto", doacao: "Doação", outro: "Outro" };

/** Os limites da função do banco: até R$ 5.000, de 1 a 200 partidas (o teto de uma reserva), até 60 dias atrás. */
export const PIX_FORA_MAX_CENTS = 500_000;
export const PIX_FORA_MAX_MATCHES = 200;
export const PIX_FORA_MAX_DAYS = 60;
/** O banco aceita até 5 minutos à frente, para o relógio de quem registra. */
const FUTURE_SLACK_MS = 5 * 60 * 1000;

const THOUSANDS = (sep: string) => new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`);

function toCents(whole: string, fraction: string): number {
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

/** Parte inteira com o separador de milhar (ou sem ele) e os centavos depois do separador decimal. */
function splitAt(clean: string, decimal: "," | "."): number | null {
  const at = clean.lastIndexOf(decimal);
  const whole = clean.slice(0, at);
  const fraction = clean.slice(at + 1);
  if (!/^\d{1,2}$/.test(fraction)) return null;
  const group = decimal === "," ? "." : ",";
  if (/^\d+$/.test(whole)) return toCents(whole, fraction);
  return THOUSANDS(group).test(whole) ? toCents(whole.split(group).join(""), fraction) : null;
}

/**
 * O valor digitado em reais, em centavos: "52,50", "52.50", "R$ 52,50", "1.234,56" ou "1,234.56". Só com
 * pontos, grupos de três dígitos são milhar ("1.500"); a vírgula sozinha é sempre a dos centavos.
 */
export function parseReais(text: string): number | null {
  const clean = text.replace(/ /g, " ").trim().replace(/^R\$\s*/i, "");
  if (!/^\d[\d.,]*$/.test(clean) || /[.,]$/.test(clean)) return null;
  const comma = clean.lastIndexOf(",");
  const dot = clean.lastIndexOf(".");
  if (comma < 0 && dot < 0) return toCents(clean, "");
  if (comma >= 0 && dot >= 0) return splitAt(clean, comma > dot ? "," : ".");
  if (comma >= 0) return clean.indexOf(",") === comma ? splitAt(clean, ",") : null;
  if (THOUSANDS(".").test(clean)) return toCents(clean.split(".").join(""), "");
  return clean.indexOf(".") === dot ? splitAt(clean, ".") : null;
}

/** O preço da partida na loja: o da opção ativa e, a partir de volumeMin, o de cada uma no pacote. */
export interface PartyPrice {
  priceCents: number;
  volumeMin: number | null;
  volumePriceCents: number | null;
}

/** Quantas partidas o valor paga pela conta da loja (com o preço de volume), de 0 a 20. */
export function suggestMatches(cents: number, price: PartyPrice | null): number {
  if (!price || price.priceCents <= 0) return 0;
  const volume = parseVolumePrice(price.volumeMin, price.volumePriceCents);
  for (let n = PIX_FORA_MAX_MATCHES; n >= 1; n -= 1) {
    if (n * unitCentsFor(n, price.priceCents, volume) <= cents) return n;
  }
  return 0;
}

/** "Pix", "Cartão" ou "Pix fora da loja (LivePix)": o jeito de pagamento como o admin lê. */
export function paymentMethodLabel(method: string, origem?: PixForaOrigem | null): string {
  if (method === "cartao") return "Cartão";
  if (method !== PIX_FORA) return "Pix";
  if (origem === "doacao") return "Doação convertida";
  return origem && origem !== "outro" ? `Pix fora da loja (${PIX_FORA_ORIGEM_ROTULO[origem]})` : "Pix fora da loja";
}

export interface PixForaInfo {
  origem: PixForaOrigem | null;
  observacao: string | null;
}

/** De onde veio e a observação de quem registrou, lidos de store_orders.details. */
export function pixForaInfo(details: unknown): PixForaInfo {
  const fields = details && typeof details === "object" ? (details as Record<string, unknown>) : {};
  const origem = PIX_FORA_ORIGENS.find((o) => o === fields.origem) ?? null;
  const note = typeof fields.observacao === "string" ? fields.observacao.trim() : "";
  return { origem, observacao: note || null };
}

/** O que impede registrar o Pix com essa data (null = aceita): a mesma janela da função do banco. */
export function paidAtProblem(iso: string, now: number): string | null {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return "A data do Pix não é válida.";
  if (at > now + FUTURE_SLACK_MS) return "A data do Pix está no futuro.";
  if (at < now - PIX_FORA_MAX_DAYS * 24 * 60 * 60 * 1000) return `Dá para registrar o Pix até ${PIX_FORA_MAX_DAYS} dias depois de ele chegar.`;
  return null;
}
