interface Textos {
  titulo: string;
  voltar: string;
  previa: string;
  nomeDoJogador: string;
  acabamento: string;
  placa: string;
  mare: string;
  sol: string;
  olho: string;
  juntos: string;
  observar: string;
  repetir: string;
  graus: { comum: string; raro: string; epico: string; lendario: string };
  semPlaca: string;
  selo: string;
  comSelo: string;
  semSelo: string;
  seloNoMiniperfil: string;
  merito: string;
  primeiraPartida: string;
  mini: string;
  apelido: string;
  entrada: string;
  nivel: string;
  online: string;
  mvp: string;
  partidas: string;
  funcao: string;
  meio: string;
  recado: string;
  ilustrativo: string;
}

export const textos = {
  pt: {
    titulo: "Identidade do jogador",
    voltar: "Voltar aos planos",
    previa: "Prévia",
    nomeDoJogador: "Placa de nome",
    acabamento: "Acabamento da placa",
    placa: "Convergência",
    mare: "Maré Alta", sol: "Coroa Solar",
    olho: "Olho no Jogo", juntos: "Juntos de Novo",
    observar: "Primeiro relatório da própria conta.",
    repetir: "Jogar outro dia com alguém do seu time.",
    graus: { comum: "Comum", raro: "Raro", epico: "Épico", lendario: "Lendário" },
    semPlaca: "Sem placa",
    selo: "Primeira Formação",
    comSelo: "Com selo",
    semSelo: "Sem selo",
    seloNoMiniperfil: "Mostrar selo no miniperfil",
    merito: "Selo de mérito",
    primeiraPartida: "Primeiro 5×5 concluído.",
    mini: "Miniperfil",
    apelido: "Teste seu apelido",
    entrada: "Ver entrada",
    nivel: "Nível 14",
    online: "Online",
    mvp: "MVPs",
    partidas: "Partidas",
    funcao: "Função",
    meio: "Meio",
    recado: "Uma última antes de dormir.",
    ilustrativo: "Dados de exemplo",
  },
  en: {
    titulo: "Player identity",
    voltar: "Back to plans",
    previa: "Preview",
    nomeDoJogador: "Nameplate",
    acabamento: "Nameplate style",
    placa: "Convergence",
    mare: "High Tide", sol: "Solar Crown",
    olho: "Eyes on the Game", juntos: "Together Again",
    observar: "First report for your account.",
    repetir: "Play again with a teammate on another day.",
    graus: { comum: "Common", raro: "Rare", epico: "Epic", lendario: "Legendary" },
    semPlaca: "No nameplate",
    selo: "First Lineup",
    comSelo: "With badge",
    semSelo: "No badge",
    seloNoMiniperfil: "Show badge on miniprofile",
    merito: "Merit badge",
    primeiraPartida: "First completed 5×5.",
    mini: "Miniprofile",
    apelido: "Try your nickname",
    entrada: "Preview entrance",
    nivel: "Level 14",
    online: "Online",
    mvp: "MVPs",
    partidas: "Matches",
    funcao: "Role",
    meio: "Mid",
    recado: "One last match before bed.",
    ilustrativo: "Sample data",
  },
  es: {
    titulo: "Identidad del jugador",
    voltar: "Volver a los planes",
    previa: "Vista previa",
    nomeDoJogador: "Placa de nombre",
    acabamento: "Estilo de la placa",
    placa: "Convergencia",
    mare: "Marea Alta", sol: "Corona Solar",
    olho: "Ojo al Juego", juntos: "Juntos de Nuevo",
    observar: "Primer informe de tu cuenta.",
    repetir: "Vuelve a jugar otro día con alguien del mismo equipo.",
    graus: { comum: "Común", raro: "Raro", epico: "Épico", lendario: "Legendario" },
    semPlaca: "Sin placa",
    selo: "Primera Formación",
    comSelo: "Con insignia",
    semSelo: "Sin insignia",
    seloNoMiniperfil: "Mostrar la insignia en el miniperfil",
    merito: "Insignia de mérito",
    primeiraPartida: "Primer 5×5 completado.",
    mini: "Miniperfil",
    apelido: "Prueba tu alias",
    entrada: "Ver entrada",
    nivel: "Nivel 14",
    online: "En línea",
    mvp: "MVP",
    partidas: "Partidas",
    funcao: "Rol",
    meio: "Medio",
    recado: "Una última antes de dormir.",
    ilustrativo: "Datos de ejemplo",
  },
} satisfies Record<"pt" | "en" | "es", Textos>;

export type { Textos };
