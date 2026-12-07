// Bindings do Worker que o código usa (além dos que o OpenNext já declara).
// O OVERLAY_R2 é o bucket privado do Cloudflare R2 onde mora o zip do
// FORMULADOTA Overlay; o binding é declarado no wrangler.jsonc e só existe
// no Worker em produção (em dev local, getCloudflareContext não o entrega).
declare global {
  interface CloudflareEnv {
    OVERLAY_R2?: R2Bucket;
    OVERLAY_WINDOWS_UPDATE_RELEASE?: string;
  }
}

export {};
