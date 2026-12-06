// Pacote Windows 0.2.0: download privado e ativação do Battle Pass pelo app.

/** Versão do overlay empacotada no zip. */
export const OVERLAY_VERSION = "0.2.0";

/** Nome do arquivo que o assinante baixa. */
export const OVERLAY_FILENAME = "FORMULADOTA-Overlay-win64.zip";

/** Tamanho do zip em bytes (conferido no build: 123.089.538). */
export const OVERLAY_SIZE_BYTES = 123_089_538;

/** SHA256 do zip (conferido no build). Quem baixa confere a integridade com ele. */
export const OVERLAY_SHA256 = "1e44b163f41b94c034b4abeb5e5993ba5092e78cf02a52336a407f3d636bee3e";

/** Bucket privado do R2 onde o zip mora. */
export const OVERLAY_BUCKET = "overlay-downloads";

/** Caminho versionado do objeto dentro do bucket. */
export const OVERLAY_STORAGE_PATH = "releases/1e44b163f41b/FORMULADOTA-Overlay-win64.zip";

/** O que o computador precisa para rodar o overlay. */
export const OVERLAY_REQUIREMENTS = [
  "Windows 10 ou 11, 64-bit",
  "Dota 2 instalado",
  "Battle Pass ativo",
] as const;

/** Tamanho legível para a tela: "117 MB" (123.089.538 bytes). */
export function overlaySizeLabel(): string {
  return `${Math.round(OVERLAY_SIZE_BYTES / (1024 * 1024))} MB`;
}
