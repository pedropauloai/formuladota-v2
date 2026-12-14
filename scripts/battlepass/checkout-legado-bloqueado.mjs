export function bloquearCheckoutLegado() {
  throw new Error(
    "Checkout legado bloqueado antes de carregar o ambiente. Use pnpm battlepass:checkout:local. " +
    "Para homologação externa, siga docs/battlepass/homologacao-checkout.md.",
  );
}
