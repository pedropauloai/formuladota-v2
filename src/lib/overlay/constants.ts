// O FORMULADOTA Overlay (Windows): o que o site precisa saber para oferecer o download.
// O zip é o build do fork pedropauloai/dota-edge-replay, compilado e validado em 06/12/2026:
// 119.125.288 bytes, SHA256 conferido no arquivo, versão 0.1.0, executável
// "FORMULADOTA Overlay.exe" dentro da pasta FORMULADOTA Overlay-win32-x64/.
// O objeto vive no bucket privado overlay-downloads e só sai por link assinado
// (GET /api/overlay/download) — a página pública nunca recebe a URL do Storage.

/** Versão do overlay empacotada no zip. */
export const OVERLAY_VERSION = "0.1.0";

/** Nome do arquivo que o assinante baixa. */
export const OVERLAY_FILENAME = "DOTA-EDGE-Overlay-win64.zip";

/** Tamanho do zip em bytes (conferido no build: 119.125.288). */
export const OVERLAY_SIZE_BYTES = 119_125_288;

/** SHA256 do zip (conferido no build). Quem baixa confere a integridade com ele. */
export const OVERLAY_SHA256 = "292cce2cabd0a9143206fe3b9793e3ea572c78fe1d07f6e44c5e3a71b1cee9d9";

/** Bucket privado do Storage onde o zip mora. */
export const OVERLAY_BUCKET = "overlay-downloads";

/** Caminho do objeto dentro do bucket (raiz). */
export const OVERLAY_STORAGE_PATH = "DOTA-EDGE-Overlay-win64.zip";

/** O que o computador precisa para rodar o overlay. */
export const OVERLAY_REQUIREMENTS = [
  "Windows 10 ou 11, 64-bit",
  "Dota 2 instalado",
  "Battle Pass ativo",
] as const;

/** Tamanho legível para a tela: "114 MB" (119.125.288 bytes). */
export function overlaySizeLabel(): string {
  return `${Math.round(OVERLAY_SIZE_BYTES / (1024 * 1024))} MB`;
}
