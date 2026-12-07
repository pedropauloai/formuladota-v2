// Pacote Windows 0.2.3: download privado e ativação do Battle Pass pelo app.

/** Versão do overlay empacotada no instalador. */
export const OVERLAY_VERSION = "0.2.3";

/** Nome do arquivo que o assinante baixa. */
export const OVERLAY_FILENAME = "FORMULADOTA-Overlay-Setup-0.2.3.exe";

/** Tamanho do instalador em bytes (conferido no build: 91.161.361). */
export const OVERLAY_SIZE_BYTES = 91_161_361;

/** SHA256 do instalador (conferido no build). Quem baixa confere a integridade com ele. */
export const OVERLAY_SHA256 = "a9f9f71e871e871422043b2f2df963195439a23ca1f682f7dd5d834cfa6f6194";

/** Bucket privado do R2 onde o zip mora. */
export const OVERLAY_BUCKET = "overlay-downloads";

/** Caminho versionado do objeto dentro do bucket. */
export const OVERLAY_STORAGE_PATH = "updates/win-x64/0.2.3/qN3ldz7uE0p-aWqumxB4Oou-iQCbOhPNqUSn5Tg9WixLUbYZCkIOA6Mj5XxJpqriyzKHfDlyMpmCqGMRvoa30Q/FORMULADOTA-Overlay-Setup-0.2.3.exe";

/** O que o computador precisa para rodar o overlay. */
export const OVERLAY_REQUIREMENTS = [
  "Windows 10 ou 11, 64-bit",
  "Dota 2 instalado",
  "Battle Pass ativo",
] as const;

/** Tamanho legível para a tela: "87 MB" (91.161.361 bytes). */
export function overlaySizeLabel(): string {
  return `${Math.round(OVERLAY_SIZE_BYTES / (1024 * 1024))} MB`;
}
