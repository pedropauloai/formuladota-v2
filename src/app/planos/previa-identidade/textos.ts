interface Textos {
  titulo: string;
  voltar: string;
  previa: string;
  nomeDoJogador: string;
  acabamento: string;
  placa: string;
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
