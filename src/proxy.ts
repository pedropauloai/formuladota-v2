import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Next 16 renomeou "middleware" → "proxy". Comportamento idêntico.
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Pula assets estáticos, imagens E áudio (/sounds/*.webm do SoundManager) — só
    // roda em rotas reais. Sem isso, o sprite de som era gateado e redirecionado pro
    // Discord OAuth quando deslogado → CORS ("Falha ao carregar sprite").
    //
    // PWA (2026-06-27): incluído `sw.js`, `manifest.webmanifest` e `icons/` na exclusão.
    // Sem isso o middleware gateava o service worker e o manifest pra visitante deslogado
    // (redirect 307 → "/"), e o navegador NUNCA oferecia "instalar o app" (manifest/SW
    // inacessíveis = critério de instalabilidade falha).
    //
    // SEO (2026-07-04): incluído `html` na exclusão. O arquivo de verificação do Google
    // Search Console (public/google*.html) era gateado e redirecionado pra home →
    // verificação do GSC falhava. Arquivos .html em public/ são estáticos por definição.
    //
    // Sala (2026-11-26): `voz/` são os arquivos do filtro do microfone (processador de áudio e RNNoise).
    // Dicas (2026-12-01): `dicas/` são os textos das dicas de mouse (pnpm gen:dicas), lidos sem login.
    "/((?!_next/static|_next/image|favicon.ico|sounds/|icons/|voz/|dicas/|replay-3d-assets/|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|webm|mp3|ogg|wav|ico|webmanifest|html)$).*)",
  ],
};
