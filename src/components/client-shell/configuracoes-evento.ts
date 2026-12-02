// Abrir as configurações (o modal da engrenagem) de fora dele: a busca do site oferece "Configurações" como página.
// Um evento da janela, para quem pede não precisar do estado do modal.

export const EVENTO_CONFIGURACOES = "formuladota:configuracoes";

export function abrirConfiguracoes(): void {
  window.dispatchEvent(new Event(EVENTO_CONFIGURACOES));
}
