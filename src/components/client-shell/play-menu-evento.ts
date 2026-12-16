// O atalho da capa pede ao dock para exibir o estado atual. Só o PlayMenu
// controla a modalidade, a sala, a fila e a seleção persistida no navegador.
export const ABRIR_MENU_JOGAR = "formuladota:abrir-menu-jogar";

export function abrirMenuJogar() {
  window.dispatchEvent(new Event(ABRIR_MENU_JOGAR));
}
