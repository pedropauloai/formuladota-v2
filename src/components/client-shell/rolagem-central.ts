/** O painel padrão rola atrás do dock; a abertura do relatório reserva também o espaço de foco. */
export function rolagemCentral(rota: string | undefined, dockVisivel: boolean, painelInterativo = false) {
  if (!dockVisivel) return { reserva: "", altura: "h-full" };

  if (rota === "/minhas-partidas" || painelInterativo) {
    // 5rem para Buscar Partida no celular; 9rem a partir de sm para a placa flutuante de visitante.
    // O conteúdo cresce antes do padding para que essa folga também exista no fim da rolagem.
    return {
      reserva: "[--report-hud-clearance:5rem] sm:[--report-hud-clearance:9rem] pb-[var(--report-hud-clearance)] scroll-pb-[var(--report-hud-clearance)]",
      altura: "min-h-full",
    };
  }

  return { reserva: "pb-[80px] xl:pb-[96px] 2xl:pb-[112px]", altura: "h-full" };
}
