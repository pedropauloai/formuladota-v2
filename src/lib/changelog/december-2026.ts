import type { ChangelogEntry } from "@/lib/queries/changelog";
import { changelogDay } from "./dates";

type Copy = readonly [title: string, ...bullets: string[]];
type Locale = "pt" | "en" | "es";
type Release = {
  id: string;
  publishedAt: string;
  category: ChangelogEntry["category"];
} & Record<Locale, Copy>;

// Backfill editorial, somente o que teve publicação verificada. As datas são
// de Brasília, no dia em que o lote foi ao ar, não o dia em que foi redigido.
// O histórico não cria notificações novas nem dispara o espelho do Discord.
const releases: readonly Release[] = [
  {
    id: "fd-2026-12-17", publishedAt: "2026-12-17T18:52:00-03:00", category: "melhoria",
    pt: ["Shards em página própria e replay mais leve",
      "A loja de Shards ganhou endereço próprio. A página do Battle Pass separa os benefícios do Passe dos pacotes de Shards.",
      "A demonstração do relatório usa uma partida de Nyx Assassin. O replay carrega menos dados antes de abrir e mantém o mesmo instante ao alternar entre 3D e 2D.",
      "A Coleção mostra a prévia e a ação de equipar no próprio item. As molduras equipadas também aparecem no miniperfil, na lista de amigos e na confirmação da busca."],
    en: ["A dedicated Shards store and a lighter replay",
      "The Shards store has its own page. Battle Pass benefits and Shards packs are now shown separately.",
      "The report demo features Nyx Assassin. The replay loads less data up front and keeps its position when switching between 3D and 2D.",
      "Collection cards now show previews and equip controls. Equipped frames also appear on miniprofiles, in the friends list, and in the ready check."],
    es: ["Tienda de Shards propia y repetición más ligera",
      "La tienda de Shards tiene su propia página. Los beneficios del Pase y los paquetes de Shards se muestran por separado.",
      "La demo del informe usa una partida de Nyx Assassin. La repetición carga menos datos al inicio y conserva el instante al alternar entre 3D y 2D.",
      "La Colección muestra la vista previa y la opción de equipar en cada ficha. Los marcos equipados también se ven en el miniperfil, la lista de amigos y la confirmación de búsqueda."],
  },
  {
    id: "fd-2026-12-16", publishedAt: "2026-12-16T12:33:00-03:00", category: "novidade",
    pt: ["Relatório interativo integrado ao replay",
      "A amostra traz lances, leitura de farm e escalações junto à linha do tempo. Selecione um lance para ir direto ao trecho da partida.",
      "O botão Ver meu relatório leva a Minhas Partidas. No celular, o botão de rever a jogada não fica mais atrás da barra inferior.",
      "O histórico da página inicial passou a mostrar os heróis dos dois times."],
    en: ["Interactive report inside the replay",
      "The demo shows moments, farming analysis, and lineups beside the timeline. Select a moment to jump to that point in the match.",
      "View my report opens My Matches. On mobile, the replay button no longer sits under the bottom bar.",
      "The homepage match history now shows the heroes on both teams."],
    es: ["Informe interactivo dentro de la repetición",
      "La demo reúne jugadas, análisis de farmeo y alineaciones junto a la línea de tiempo. Selecciona una jugada para saltar a ese punto.",
      "Ver mi informe abre Mis partidas. En móvil, la barra inferior ya no tapa el botón para revisar la jugada.",
      "El historial de la página inicial muestra los héroes de ambos equipos."],
  },
  {
    id: "fd-2026-12-15", publishedAt: "2026-12-15T22:19:00-03:00", category: "melhoria",
    pt: ["Nova capa e acesso mais direto à Liga",
      "A página inicial ganhou três caminhos: Jogar, Evoluir e Personalizar. Buscar Partida voltou a ocupar o botão principal; Jogar com PPA continua dentro dele.",
      "Histórico, Ranking e MMR passaram a ter atalhos na lateral. Os provadores de cosméticos permitem experimentar o visual sem equipar ou comprar a peça."],
    en: ["New homepage and easier League access",
      "The homepage has three paths: Play, Improve, and Customize. Find Match is back as the primary button, with Play with PPA inside.",
      "Match History, Ranking, and MMR have sidebar shortcuts. Cosmetic previews let you try a look without equipping or buying it."],
    es: ["Nueva portada y acceso más directo a la Liga",
      "La portada ofrece tres caminos: Jugar, Mejorar y Personalizar. Buscar partida volvió al botón principal; Jugar con PPA sigue dentro.",
      "Historial, Clasificación y MMR tienen accesos en la barra lateral. El probador permite ver cosméticos sin equiparlos ni comprarlos."],
  },
  {
    id: "fd-2026-12-14", publishedAt: "2026-12-14T11:33:00-03:00", category: "melhoria",
    pt: ["Amostra do relatório mais fácil de encontrar",
      "Minhas Partidas e a demonstração do relatório ganharam prévias próprias para compartilhar. A amostra também passou a constar no mapa do site.",
      "O logotipo pré-carregado em Planos, Meta e na demonstração ficou mais leve, sem mudar as proporções."],
    en: ["A report demo that is easier to find",
      "My Matches and the report demo now have dedicated sharing previews. The demo was also added to the sitemap.",
      "The preloaded logo on Plans, Meta, and the demo is lighter without changing its proportions."],
    es: ["Una demo del informe más fácil de encontrar",
      "Mis partidas y la demo del informe tienen vistas previas propias al compartir. La demo también se añadió al mapa del sitio.",
      "El logotipo precargado en Planes, Meta y la demo pesa menos sin cambiar de proporción."],
  },
  {
    id: "fd-2026-12-13", publishedAt: "2026-12-13T22:27:00-03:00", category: "melhoria",
    pt: ["Fichas de heróis com Visão geral, Build e Partidas",
      "As fichas ganharam painel de visão geral, navegação alfabética entre heróis e abas para conferir a build e o histórico. A visão geral inclui atributos e combate.",
      "A build sugerida mostra os quatro níveis de talento. No histórico, só fica destacada a escolha registrada naquela partida.",
      "As fichas também ganharam um atalho para abrir seu relatório grátis."],
    en: ["Hero pages with Overview, Build, and Matches",
      "Hero pages gained an overview, alphabetical hero navigation, and tabs for builds and match history. The overview displays attributes and combat stats.",
      "Suggested builds show all four talent levels. Match history highlights only the choice recorded in that match.",
      "Hero pages also now link to your free report."],
    es: ["Fichas de héroe con Resumen, Build y Partidas",
      "Las fichas incorporaron una vista general, navegación alfabética y pestañas de build e historial. El resumen muestra atributos y estadísticas de combate.",
      "La build sugerida muestra los cuatro niveles de talento. El historial destaca solo la elección registrada en esa partida.",
      "Las fichas también ofrecen un acceso a tu informe gratis."],
  },
  {
    id: "fd-2026-12-12", publishedAt: "2026-12-12T13:21:00-03:00", category: "melhoria",
    pt: ["Itens iniciais, progressão e talentos mais claros",
      "Wards, sentries e consumíveis de reposição saíram apenas da progressão de compras; continuam nos itens iniciais quando comprados no começo.",
      "Moon Shard e os itens de Aghanim continuam na progressão. O histórico de talentos passou a indicar a escolha feita.",
      "Bex & Bogg ganhou retrato no draft do histórico."],
    en: ["Clearer starting items, item progression, and talents",
      "Wards, sentries, and replenishable consumables are omitted only from item progression. They still appear as starting items when bought at the start.",
      "Moon Shard and Aghanim items still appear in progression. Talent history shows the choice made in that match.",
      "Bex & Bogg now have a portrait in match drafts."],
    es: ["Objetos iniciales, progresión y talentos más claros",
      "Los wards, sentries y consumibles de reposición se omiten solo en la progresión. Siguen visibles entre los objetos iniciales si se compraron al principio.",
      "Moon Shard y los objetos de Aghanim permanecen en la progresión. El historial de talentos indica la opción elegida.",
      "Bex & Bogg tienen retrato en el draft del historial."],
  },
  {
    id: "fd-2026-12-10", publishedAt: "2026-12-10T17:12:00-03:00", category: "melhoria",
    pt: ["Mais partidas no histórico dos heróis",
      "As partidas passaram a mostrar draft, KDA, compras por horário, inventário final e ordem das habilidades sem expandir a linha.",
      "A lista mostra até 20 partidas por página, da mais recente à mais antiga, sem o antigo teto de 40. A coleta 7k+ deixou de descartar partidas por um teto fixo de 6 mil."],
    en: ["More matches in hero history",
      "Match rows show the draft, KDA, timed purchases, final inventory, and skill order without expanding the row.",
      "History displays up to 20 matches per page, newest first, with no 40-match cap. The 7k+ archive no longer drops matches at a fixed 6,000-match cap."],
    es: ["Más partidas en el historial de héroes",
      "Las filas muestran draft, KDA, compras por minuto, inventario final y orden de habilidades sin abrir detalles adicionales.",
      "El historial muestra hasta 20 partidas por página, de más reciente a más antigua, sin el límite de 40. El registro 7k+ dejó de descartar partidas por un tope fijo de 6000."],
  },
  {
    id: "fd-2026-12-08", publishedAt: "2026-12-08T10:45:00-03:00", category: "melhoria",
    pt: ["Os cinco melhores por função no Meta",
      "O Meta passou a abrir com os cinco melhores de cada função, tanto no celular quanto no desktop. O ranking completo continua abaixo.",
      "Um atalho leva direto à tabela completa."],
    en: ["The top five by role in Meta",
      "Meta now opens with the top five for each role on both mobile and desktop. The full ranking remains below.",
      "A shortcut jumps straight to the full table."],
    es: ["Los cinco mejores por posición en Meta",
      "Meta abre con los cinco mejores de cada posición en móvil y escritorio. La clasificación completa sigue debajo.",
      "Un acceso permite saltar directamente a la tabla completa."],
  },
  {
    id: "fd-2026-12-07", publishedAt: "2026-12-07T15:44:00-03:00", category: "novidade",
    pt: ["Primeira amostra do Meta 7.000+",
      "O Meta começou a mostrar escolhas e vitórias de ranqueadas All Pick com MMR médio confirmado no patch 7.42a. A página identifica quando a amostra ainda é parcial."],
    en: ["The first 7,000+ Meta sample",
      "Meta began showing picks and wins from ranked All Pick matches with a confirmed average MMR in patch 7.42a. The page identifies when the sample is still partial."],
    es: ["Primera muestra del Meta 7000+",
      "Meta empezó a mostrar selecciones y victorias de partidas clasificatorias All Pick con MMR medio confirmado en el parche 7.42a. La página avisa cuando la muestra aún es parcial."],
  },
];

export function decemberArchive(locale: string): ChangelogEntry[] {
  const lang = locale.startsWith("es") ? "es" : locale.startsWith("en") ? "en" : "pt";
  return releases.map(({ id, publishedAt, category, [lang]: [title, ...bullets] }) => ({
    id, publishedAt, category, title, bodyMd: bullets.map(bullet => `- ${bullet}`).join("\n"),
  }));
}

export function mergeDecemberArchive<T extends Omit<ChangelogEntry, "bodyMd">>(
  published: readonly T[],
  archive: readonly T[],
): T[] {
  // An already-published database entry wins over an identical backfill item.
  // Do not deduplicate by title alone: the same title can recur another day.
  const dayTitle = (entry: T) =>
    `${changelogDay(entry.publishedAt, "en-CA")}|${entry.title.trim().normalize("NFC").toLocaleLowerCase()}`;
  const publishedKeys = new Set(published.map(dayTitle));
  const entries = new Map(archive.filter(entry => !publishedKeys.has(dayTitle(entry))).map(entry => [entry.id, entry]));
  for (const entry of published) entries.set(entry.id, entry);
  return [...entries.values()].sort((a, b) =>
    Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.id.localeCompare(b.id),
  );
}
