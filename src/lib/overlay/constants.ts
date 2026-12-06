// Metadados do pacote Windows servido exclusivamente a assinantes do Battle Pass.
// O arquivo é privado e transmitido pelo Worker através do binding OVERLAY_R2.

/** Versão do overlay empacotada no zip. */
export const OVERLAY_VERSION = "0.1.0";

/** Nome do arquivo que o assinante baixa. */
export const OVERLAY_FILENAME = "FORMULADOTA-Overlay-win64.zip";

/** Tamanho do zip em bytes (conferido no build: 122.858.266). */
export const OVERLAY_SIZE_BYTES = 122_858_266;

/** SHA256 do zip (conferido no build). Quem baixa confere a integridade com ele. */
export const OVERLAY_SHA256 = "c02c4913d2a14269cafa45c7ba9e58f11e36b88e5704b12113a98ffb8fd700cc";

/** Bucket privado do R2 onde o zip mora. */
export const OVERLAY_BUCKET = "overlay-downloads";

/** Caminho versionado do objeto dentro do bucket. */
export const OVERLAY_STORAGE_PATH = "releases/c02c4913d2a1/FORMULADOTA-Overlay-win64.zip";

/** O que o computador precisa para rodar o overlay. */
export const OVERLAY_REQUIREMENTS = [
  "Windows 10 ou 11, 64-bit",
  "Dota 2 instalado",
  "Battle Pass ativo",
] as const;

/** Tamanho legível para a tela: "117 MB" (122.858.266 bytes). */
export function overlaySizeLabel(): string {
  return `${Math.round(OVERLAY_SIZE_BYTES / (1024 * 1024))} MB`;
}
