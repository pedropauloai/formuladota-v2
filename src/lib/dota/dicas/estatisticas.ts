// As dicas das estatísticas de partida: o nome com o termo do cliente do Dota em cada idioma (arquivos de idioma do
// jogo: pós-jogo, relatório de batalha, modo espectador) e uma linha dizendo o que é. Quando o jogo já tem essa
// linha (dano em heróis, dano a torres, cura em heróis), ela vem do jogo. Fica fora das mensagens do site porque
// só a caixinha usa, e ela carrega na primeira dica: nenhuma página leva estes textos de saída.

import type { Idioma } from "./carregar";

interface TextoEstatistica {
  nome: string;
  texto: string;
}

type Catalogo = Record<string, Record<Idioma, TextoEstatistica>>;

export const ESTATISTICAS = {
  kda: {
    pt: { nome: "V/M/A", texto: "Vítimas, mortes e assistências do herói na partida." },
    en: { nome: "K / D / A", texto: "Kills, deaths and assists of the hero in the match." },
    es: { nome: "V / M / A", texto: "Víctimas, muertes y asistencias del héroe en la partida." },
  },
  kills: {
    pt: { nome: "Vítimas", texto: "Heróis inimigos em que o herói deu o golpe final." },
    en: { nome: "Kills", texto: "Enemy heroes the hero landed the final blow on." },
    es: { nome: "Víctimas", texto: "Héroes enemigos a los que el héroe les dio el golpe final." },
  },
  deaths: {
    pt: { nome: "Mortes", texto: "Vezes que o herói morreu." },
    en: { nome: "Deaths", texto: "Times the hero died." },
    es: { nome: "Muertes", texto: "Veces que murió el héroe." },
  },
  assists: {
    pt: { nome: "Assistências", texto: "Vítimas em que o herói ajudou sem dar o golpe final." },
    en: { nome: "Assists", texto: "Kills the hero helped with without landing the final blow." },
    es: { nome: "Asistencias", texto: "Víctimas en las que el héroe ayudó sin dar el golpe final." },
  },
  lastHits: {
    pt: { nome: "Finalizações de criaturas", texto: "Criaturas em que o herói deu o golpe final e ficou com o ouro." },
    en: { nome: "Creep Last Hits", texto: "Creeps the hero landed the final blow on, earning their gold." },
    es: { nome: "Últimos golpes a creeps", texto: "Creeps a los que el héroe remató para quedarse con su oro." },
  },
  denies: {
    pt: { nome: "Negações de criaturas", texto: "Criaturas aliadas que o herói finalizou para negar ouro e experiência ao adversário." },
    en: { nome: "Creep Denies", texto: "Allied creeps the hero finished off to deny gold and experience to the enemy." },
    es: { nome: "Denegaciones de creeps", texto: "Creeps aliados que el héroe remató para negarle oro y experiencia al rival." },
  },
  lastHitsDenies: {
    pt: { nome: "Finalizações / Negações", texto: "Criaturas finalizadas pelo herói, que dão ouro, e criaturas aliadas que ele negou ao adversário." },
    en: { nome: "Last Hits / Denies", texto: "Creeps the hero last hit for gold, and allied creeps denied to the enemy." },
    es: { nome: "Últimos golpes / Denegaciones", texto: "Creeps que el héroe remató para ganar oro y creeps aliados que le negó al rival." },
  },
  gpm: {
    pt: { nome: "Ouro por minuto", texto: "Média de ouro que o herói ganhou a cada minuto da partida." },
    en: { nome: "Gold Per Minute", texto: "Average gold the hero earned each minute of the match." },
    es: { nome: "Oro por minuto", texto: "Promedio de oro que ganó el héroe en cada minuto de la partida." },
  },
  xpm: {
    pt: { nome: "Experiência por minuto", texto: "Média de experiência que o herói ganhou a cada minuto da partida." },
    en: { nome: "Experience Per Minute", texto: "Average experience the hero earned each minute of the match." },
    es: { nome: "Experiencia por minuto", texto: "Promedio de experiencia que ganó el héroe en cada minuto de la partida." },
  },
  netWorth: {
    pt: { nome: "Patrimônio líquido", texto: "O ouro em mãos somado ao valor de todos os itens do herói." },
    en: { nome: "Net Worth", texto: "Gold on hand plus the value of all the hero's items." },
    es: { nome: "Valor neto", texto: "El oro disponible más el valor de todos los objetos del héroe." },
  },
  heroDamage: {
    pt: { nome: "Dano em heróis", texto: "Quantidade de dano causado a heróis inimigos." },
    en: { nome: "Hero Damage", texto: "Amount of Damage done to Enemy Heroes." },
    es: { nome: "Daño a héroes", texto: "Cantidad de daño infligido a héroes enemigos." },
  },
  towerDamage: {
    pt: { nome: "Dano a torres", texto: "Dano causado a torres e quartéis." },
    en: { nome: "Tower Damage", texto: "Damage done to towers and barracks." },
    es: { nome: "Daño a torres", texto: "Daño infligido a torres y barracones." },
  },
  heroHealing: {
    pt: { nome: "Cura em heróis", texto: "Quantidade de cura em heróis aliados." },
    en: { nome: "Hero Healing", texto: "Amount of Healing done to Teammates." },
    es: { nome: "Curación a héroes", texto: "Curación realizada a compañeros de equipo." },
  },
  level: {
    pt: { nome: "Nível do herói", texto: "O nível que o herói alcançou na partida." },
    en: { nome: "Hero Level", texto: "The level the hero reached in the match." },
    es: { nome: "Nivel de héroe", texto: "El nivel que alcanzó el héroe en la partida." },
  },
  teamfight: {
    pt: { nome: "Participação em batalhas entre equipes", texto: "Parte das vítimas do time em que o herói participou, com o golpe final ou com assistência." },
    en: { nome: "Teamfight Participation", texto: "Share of the team's kills the hero took part in, with the kill or an assist." },
    es: { nome: "Participación en peleas de equipo", texto: "Parte de las víctimas del equipo en las que participó el héroe, con el golpe final o una asistencia." },
  },
  mmrChange: {
    pt: { nome: "MMR da partida", texto: "O MMR que esta partida somou ou tirou na temporada do FORMULADOTA." },
    en: { nome: "Match MMR", texto: "The MMR this match added or took away in the FORMULADOTA season." },
    es: { nome: "MMR de la partida", texto: "El MMR que esta partida sumó o restó en la temporada de FORMULADOTA." },
  },
  lane: {
    pt: { nome: "Trilha", texto: "A trilha em que o herói jogou o começo da partida." },
    en: { nome: "Lane", texto: "The lane the hero played in the early game." },
    es: { nome: "Senda", texto: "La senda en la que el héroe jugó el inicio de la partida." },
  },
  laneEfficiency: {
    pt: { nome: "Eficiência na trilha", texto: "O ouro dos primeiros 10 minutos comparado ao máximo possível na trilha." },
    en: { nome: "Lane Efficiency", texto: "Gold from the first 10 minutes compared to the most possible in lane." },
    es: { nome: "Eficiencia en la senda", texto: "El oro de los primeros 10 minutos comparado con el máximo posible en la senda." },
  },
  apm: {
    pt: { nome: "Ações por minuto", texto: "Média de comandos por minuto: cliques, habilidades e itens usados." },
    en: { nome: "Actions Per Minute", texto: "Average commands per minute: clicks, abilities and items used." },
    es: { nome: "Acciones por minuto", texto: "Promedio de órdenes por minuto: clics, habilidades y objetos usados." },
  },
  neutralKills: {
    pt: { nome: "Criaturas neutras mortas", texto: "Criaturas neutras que o herói matou." },
    en: { nome: "Neutral Creeps Killed", texto: "Neutral creeps the hero killed." },
    es: { nome: "Creeps neutrales asesinados", texto: "Creeps neutrales que mató el héroe." },
  },
  roshanKills: {
    pt: { nome: "Roshans mortos", texto: "Vezes que o herói deu o golpe final no Roshan." },
    en: { nome: "Roshan Kills", texto: "Times the hero landed the final blow on Roshan." },
    es: { nome: "Roshans asesinados", texto: "Veces que el héroe le dio el golpe final a Roshan." },
  },
  towerKills: {
    pt: { nome: "Torres destruídas", texto: "Torres em que o herói deu o golpe final." },
    en: { nome: "Tower Kills", texto: "Towers the hero landed the final blow on." },
    es: { nome: "Torres destruidas", texto: "Torres a las que el héroe les dio el golpe final." },
  },
  runes: {
    pt: { nome: "Runas obtidas", texto: "Runas que o herói pegou no mapa." },
    en: { nome: "Runes Grabbed", texto: "Runes the hero picked up on the map." },
    es: { nome: "Runas recolectadas", texto: "Runas que el héroe recogió en el mapa." },
  },
  buybacks: {
    pt: { nome: "Recompra", texto: "Vezes que o herói pagou ouro para voltar na hora, sem esperar renascer." },
    en: { nome: "Buyback", texto: "Times the hero paid gold to come back right away instead of waiting to respawn." },
    es: { nome: "Resurrección", texto: "Veces que el héroe pagó oro para volver al instante sin esperar a reaparecer." },
  },
  stuns: {
    pt: { nome: "Atordoamentos", texto: "Segundos de atordoamento que o herói aplicou nos inimigos." },
    en: { nome: "Stuns", texto: "Seconds of stun the hero applied to enemies." },
    es: { nome: "Aturdimientos", texto: "Segundos de aturdimiento que el héroe aplicó a los enemigos." },
  },
  damageTaken: {
    pt: { nome: "Dano recebido", texto: "Todo o dano que o herói sofreu na partida." },
    en: { nome: "Damage Taken", texto: "All the damage the hero took in the match." },
    es: { nome: "Daño recibido", texto: "Todo el daño que recibió el héroe en la partida." },
  },
  maxHit: {
    pt: { nome: "Maior golpe", texto: "O maior dano de uma vez só em um herói inimigo, de ataque ou de habilidade." },
    en: { nome: "Biggest Hit", texto: "The most damage dealt to an enemy hero at once, by attack or ability." },
    es: { nome: "Mayor golpe", texto: "El mayor daño de una sola vez a un héroe enemigo, con ataque o habilidad." },
  },
  heroHits: {
    pt: { nome: "Acertos em heróis", texto: "Vezes que o herói causou dano a um herói inimigo." },
    en: { nome: "Hero Hits", texto: "Times the hero dealt damage to an enemy hero." },
    es: { nome: "Impactos a héroes", texto: "Veces que el héroe infligió daño a un héroe enemigo." },
  },
  multiKill: {
    pt: { nome: "Matança", texto: "O maior número de vítimas em sequência rápida: 2 é dupla, 3 é tripla." },
    en: { nome: "Multi Kill", texto: "The most kills in a quick sequence: 2 is a double, 3 is a triple." },
    es: { nome: "Asesinato múltiple", texto: "La mayor cantidad de víctimas en secuencia rápida: 2 es doble, 3 es triple." },
  },
  killStreak: {
    pt: { nome: "Sequência de vítimas", texto: "O maior número de vítimas seguidas sem morrer." },
    en: { nome: "Kill Streak", texto: "The most kills in a row without dying." },
    es: { nome: "Racha de víctimas", texto: "La mayor cantidad de víctimas seguidas sin morir." },
  },
  observerPlaced: {
    pt: { nome: "Wards colocadas", texto: "Wards que o herói colocou para dar visão do mapa." },
    en: { nome: "Observer Wards Placed", texto: "Observer Wards the hero placed to give map vision." },
    es: { nome: "Guardianes Observadores colocados", texto: "Guardianes Observadores que el héroe colocó para dar visión del mapa." },
  },
  sentryPlaced: {
    pt: { nome: "Sentries colocadas", texto: "Sentries que o herói colocou para ver unidades invisíveis." },
    en: { nome: "Sentry Wards Placed", texto: "Sentry Wards the hero placed to see invisible units." },
    es: { nome: "Guardianes Centinela colocados", texto: "Guardianes Centinela que el héroe colocó para ver unidades invisibles." },
  },
  observerKilled: {
    pt: { nome: "Wards destruídas", texto: "Wards inimigas que o herói destruiu." },
    en: { nome: "Observer Wards Destroyed", texto: "Enemy Observer Wards the hero destroyed." },
    es: { nome: "Guardianes Observadores destruidos", texto: "Guardianes Observadores enemigos que el héroe destruyó." },
  },
  sentryKilled: {
    pt: { nome: "Sentries destruídas", texto: "Sentries inimigas que o herói destruiu." },
    en: { nome: "Sentry Wards Destroyed", texto: "Enemy Sentry Wards the hero destroyed." },
    es: { nome: "Guardianes Centinela destruidos", texto: "Guardianes Centinela enemigos que el héroe destruyó." },
  },
  campsStacked: {
    pt: { nome: "Acampamentos acumulados", texto: "Acampamentos de criaturas neutras que o herói puxou na hora certa para nascer mais criaturas." },
    en: { nome: "Camps Stacked", texto: "Neutral camps the hero pulled at the right time so more creeps spawn." },
    es: { nome: "Campamentos neutrales acumulados", texto: "Campamentos neutrales que el héroe atrajo a tiempo para que aparezcan más creeps." },
  },
  creepsStacked: {
    pt: { nome: "Criaturas acumuladas", texto: "Criaturas neutras a mais que os acúmulos do herói fizeram nascer." },
    en: { nome: "Creeps Stacked", texto: "Extra neutral creeps the hero's stacks made spawn." },
    es: { nome: "Creeps acumulados", texto: "Creeps neutrales extra que aparecieron por las acumulaciones del héroe." },
  },
  killsPerMin: {
    pt: { nome: "Vítimas por minuto", texto: "Média de vítimas do herói a cada minuto." },
    en: { nome: "Kills Per Minute", texto: "Average kills by the hero each minute." },
    es: { nome: "Víctimas por minuto", texto: "Promedio de víctimas del héroe en cada minuto." },
  },
  lastHitsPerMin: {
    pt: { nome: "Finalizações por minuto", texto: "Média de criaturas finalizadas pelo herói a cada minuto." },
    en: { nome: "Last Hits Per Minute", texto: "Average creeps the hero last hit each minute." },
    es: { nome: "Últimos golpes por minuto", texto: "Promedio de creeps rematados por el héroe en cada minuto." },
  },
  heroDamagePerMin: {
    pt: { nome: "Dano em heróis por minuto", texto: "Média de dano em heróis inimigos a cada minuto." },
    en: { nome: "Hero Damage Per Minute", texto: "Average damage to enemy heroes each minute." },
    es: { nome: "Daño a héroes por minuto", texto: "Promedio de daño a héroes enemigos en cada minuto." },
  },
  heroHealingPerMin: {
    pt: { nome: "Cura em heróis por minuto", texto: "Média de cura em heróis aliados a cada minuto." },
    en: { nome: "Hero Healing Per Minute", texto: "Average healing on allied heroes each minute." },
    es: { nome: "Curación a héroes por minuto", texto: "Promedio de curación a héroes aliados en cada minuto." },
  },
  percentile: {
    pt: { nome: "Percentil", texto: "Em quantas de cada 100 partidas com este herói o número foi menor que o seu." },
    en: { nome: "Percentile", texto: "Out of every 100 matches with this hero, how many had a lower number than yours." },
    es: { nome: "Percentil", texto: "De cada 100 partidas con este héroe, en cuántas el número fue menor que el tuyo." },
  },
  gold: {
    pt: { nome: "Ouro", texto: "O ouro que o herói tinha em mãos naquele momento." },
    en: { nome: "Gold", texto: "The gold the hero had on hand at that moment." },
    es: { nome: "Oro", texto: "El oro que el héroe tenía disponible en ese momento." },
  },
  levelOverTime: {
    pt: { nome: "Nível", texto: "O nível que o herói tinha naquele momento da partida." },
    en: { nome: "Level", texto: "The level the hero had at that moment of the match." },
    es: { nome: "Nivel", texto: "El nivel que tenía el héroe en ese momento de la partida." },
  },
  winChance: {
    pt: { nome: "Probabilidade de vitória", texto: "A chance de cada time vencer naquele momento da partida, estimada pelo STRATZ." },
    en: { nome: "Win Probability", texto: "Each team's chance of winning at that moment of the match, as estimated by STRATZ." },
    es: { nome: "Probabilidad de victoria", texto: "La probabilidad de que cada equipo gane en ese momento de la partida, según la estimación de STRATZ." },
  },
  advantage: {
    pt: { nome: "Vantagem", texto: "A diferença de patrimônio líquido e de experiência entre os dois times a cada momento." },
    en: { nome: "Advantage", texto: "The net worth and experience difference between the two teams at each moment." },
    es: { nome: "Ventaja", texto: "La diferencia de valor neto y de experiencia entre los dos equipos en cada momento." },
  },
  goldAdvantage: {
    pt: { nome: "Vantagem de ouro", texto: "A diferença de patrimônio líquido entre os dois times a cada momento." },
    en: { nome: "Gold Advantage", texto: "The net worth difference between the two teams at each moment." },
    es: { nome: "Ventaja de oro", texto: "La diferencia de valor neto entre los dos equipos en cada momento." },
  },
  xpAdvantage: {
    pt: { nome: "Vantagem de experiência", texto: "A diferença de experiência entre os dois times a cada momento." },
    en: { nome: "Experience Advantage", texto: "The experience difference between the two teams at each moment." },
    es: { nome: "Ventaja de experiencia", texto: "La diferencia de experiencia entre los dos equipos en cada momento." },
  },
  fightDeaths: {
    pt: { nome: "Mortes na luta", texto: "Heróis que morreram nesta luta, somando os dois times." },
    en: { nome: "Fight Deaths", texto: "Heroes who died in this fight, counting both teams." },
    es: { nome: "Muertes en la pelea", texto: "Héroes que murieron en esta pelea, sumando los dos equipos." },
  },
  fightGold: {
    pt: { nome: "Ouro na luta", texto: "O ouro que o time ganhou ou perdeu nesta luta." },
    en: { nome: "Fight Gold", texto: "The gold the team gained or lost in this fight." },
    es: { nome: "Oro en la pelea", texto: "El oro que el equipo ganó o perdió en esta pelea." },
  },
  boxStops: {
    pt: { nome: "Paradas", texto: "As mortes do herói até este momento: cada uma é uma parada no box." },
    en: { nome: "Stops", texto: "The hero's deaths up to this moment: each one is a pit stop." },
    es: { nome: "Paradas", texto: "Las muertes del héroe hasta este momento: cada una es una parada en boxes." },
  },
  boxTimeOut: {
    pt: { nome: "Tempo fora", texto: "O tempo que o herói passou morto, esperando renascer." },
    en: { nome: "Time Out", texto: "The time the hero spent dead, waiting to respawn." },
    es: { nome: "Tiempo fuera", texto: "El tiempo que el héroe pasó muerto, esperando reaparecer." },
  },
  boxLost: {
    pt: { nome: "Ouro perdido", texto: "O ouro que o herói perdeu ao morrer." },
    en: { nome: "Gold Lost", texto: "The gold the hero lost on death." },
    es: { nome: "Oro perdido", texto: "El oro que el héroe perdió al morir." },
  },
  boxFed: {
    pt: { nome: "Ouro entregue", texto: "O ouro que os inimigos ganharam com as mortes do herói." },
    en: { nome: "Gold Fed", texto: "The gold the enemies earned from the hero's deaths." },
    es: { nome: "Oro entregado", texto: "El oro que ganaron los enemigos con las muertes del héroe." },
  },
  boxMissed: {
    pt: { nome: "Farm perdido", texto: "O ouro que o herói deixou de fazer enquanto estava morto." },
    en: { nome: "Missed Farm", texto: "The gold the hero did not make while dead." },
    es: { nome: "Farmeo perdido", texto: "El oro que el héroe dejó de conseguir mientras estaba muerto." },
  },
  boxPrice: {
    pt: { nome: "Preço das mortes", texto: "A soma do ouro perdido, do ouro entregue e do farm perdido." },
    en: { nome: "Price of Deaths", texto: "Gold lost plus gold fed plus missed farm." },
    es: { nome: "Precio de las muertes", texto: "La suma del oro perdido, el oro entregado y el farmeo perdido." },
  },
  winRate: {
    pt: { nome: "Taxa de vitória", texto: "A parte das partidas que terminaram em vitória." },
    en: { nome: "Winrate", texto: "The share of matches that ended in a win." },
    es: { nome: "Tasa de victorias", texto: "La parte de las partidas que terminaron en victoria." },
  },
  notaDesempenho: {
    pt: { nome: "Nota de desempenho", texto: "A nota do motor de MMR do FORMULADOTA, de 0 a 1: o que a função pede (percentis do herói, lutas e visão) somado ao impacto na partida." },
    en: { nome: "Performance Score", texto: "The FORMULADOTA MMR engine score, from 0 to 1: what the role asks for (hero percentiles, fights and vision) plus the impact on the match." },
    es: { nome: "Nota de desempeño", texto: "La nota del motor de MMR de FORMULADOTA, de 0 a 1: lo que pide la función (percentiles del héroe, peleas y visión) sumado al impacto en la partida." },
  },
} satisfies Catalogo;

export type IdEstatistica = keyof typeof ESTATISTICAS;

export function textoEstatistica(id: string, idioma: Idioma): TextoEstatistica | null {
  const entrada = (ESTATISTICAS as Catalogo)[id];
  return entrada ? entrada[idioma] : null;
}
