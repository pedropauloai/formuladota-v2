interface Textos {
  titulo: string;
  voltar: string;
  previa: string;
  nomeDoJogador: string;
  acabamento: string;
  largada: string;
  mapa: string;
  rever: string;
  farol: string;
  apoiar: string;
  funcoes: string;
  variar: string;
  brasa: string;
  dominar: string;
  tempo: string;
  durar: string;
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
    largada: "Largada",
    mapa: "Mapa Aberto", rever: "Rever uma partida no replay.",
    farol: "Farol do Rio", apoiar: "Concluir cinco partidas de suporte.",
    funcoes: "Cinco Funções", variar: "Vencer em cada uma das cinco funções.",
    brasa: "Brasa Eterna", dominar: "Vencer dez partidas com o mesmo herói.",
    tempo: "Além da Hora", durar: "Concluir uma partida de uma hora ou mais.",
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
    largada: "Launch",
    mapa: "Open Map", rever: "Watch a match replay.",
    farol: "River Beacon", apoiar: "Finish five matches as a support.",
    funcoes: "Five Roles", variar: "Win in each of the five roles.",
    brasa: "Eternal Ember", dominar: "Win ten matches with the same hero.",
    tempo: "Overtime", durar: "Finish a match that lasts at least an hour.",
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
    largada: "Salida",
    mapa: "Mapa Abierto", rever: "Ver una repetición de partida.",
    farol: "Faro del Río", apoiar: "Completar cinco partidas de soporte.",
    funcoes: "Cinco Roles", variar: "Ganar en cada uno de los cinco roles.",
    brasa: "Brasa Eterna", dominar: "Ganar diez partidas con el mismo héroe.",
    tempo: "Tiempo Extra", durar: "Completar una partida de una hora o más.",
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
