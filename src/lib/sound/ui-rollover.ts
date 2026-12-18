/**
 * Opt-in de rollover nos controles principais. Pointerover delegado cobre trocas de rota
 * sem adicionar JS aos controles do servidor; relatedTarget ignora ícones e textos filhos.
 */
export function listenForUiRollover(root: Document, play: () => void): () => void {
  const onPointerOver = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || event.buttons !== 0) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const control = target.closest("[data-ui-rollover]");
    if (!control || control.closest(":disabled, [aria-disabled='true'], [inert]")) return;
    if (event.relatedTarget instanceof Node && control.contains(event.relatedTarget)) return;
    play();
  };

  root.addEventListener("pointerover", onPointerOver, { passive: true });
  return () => root.removeEventListener("pointerover", onPointerOver);
}
