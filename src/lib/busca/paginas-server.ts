// As páginas da busca com rótulo e termos no idioma de quem vê. Os textos (buscaPaginas) ficam fora do pacote que o
// navegador recebe em toda página: a barra de cima resolve aqui e manda pronto só o que a pessoa pode abrir.

import "server-only";
import { getTranslations } from "next-intl/server";
import { paginasDaBusca, type FiltroPaginas, type PaginaRotulada } from "./paginas";

export async function paginasRotuladas(filtro: FiltroPaginas): Promise<PaginaRotulada[]> {
  const t = await getTranslations("buscaPaginas");
  return paginasDaBusca(filtro).map((p) => ({ ...p, rotulo: t(`paginas.${p.chave}`), termos: t(`termos.${p.chave}`) }));
}
