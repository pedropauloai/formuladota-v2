// Identidade canônica do usuário — fonte ÚNICA de verdade pro nome/avatar exibidos.
// Decisão Pedro 2026-06-03 (ver memory/project_identidade_antianonimato): anonimato é
// PROIBIDO. O nome é o nick consistente entre as redes (Discord + Steam hoje; Twitch/
// YouTube/Instagram/X no futuro).
//
// NOME = HANDLE DO DISCORD primeiro (Pedro 2026-07-02): o @ do Discord é ESTÁVEL, e a
// persona da Steam tem cultura de ser trocada (às vezes a cada derrota) pra se esconder
// — o oposto do anti-anonimato. Steam persona vira só fallback. O AVATAR continua Steam
// (mais "de jogo") > Discord.
//
// Use displayName()/displayAvatar() em TODO lugar em vez de espalhar
// `steamLink?.persona ?? profile?.username` — isso elimina a bagunça de nomes divergentes.

export interface IdentitySources {
  /** Persona da conta Steam vinculada (nome no jogo). */
  steamPersona?: string | null;
  /** Avatar da Steam. */
  steamAvatar?: string | null;
  /** Username do Discord (login). */
  discordUsername?: string | null;
  /** Avatar do Discord. */
  discordAvatar?: string | null;
}

/** Nome canônico: HANDLE do Discord (estável) > persona Steam (fallback). Nunca vazio. */
export function displayName(src: IdentitySources): string {
  const discord = src.discordUsername?.trim();
  if (discord) return discord;
  const steam = src.steamPersona?.trim();
  if (steam) return steam;
  return "Anônimo";
}

/** Avatar canônico: Steam > Discord > null. */
export function displayAvatar(src: IdentitySources): string | null {
  return src.steamAvatar ?? src.discordAvatar ?? null;
}

/** Iniciais pro fallback de avatar (2 chars). */
export function displayInitials(src: IdentitySources): string {
  return displayName(src).slice(0, 2).toUpperCase();
}

// Normaliza um nick pra comparação (case-insensitive, sem espaços nas pontas).
function norm(s: string | null | undefined): string {
  return (s ?? "").trim().toLowerCase();
}

/**
 * Os nicks das redes batem? Anti-anonimato: o usuário DEVE usar o mesmo nick em todas
 * as redes. Só compara quando ambos existem (Steam vinculada + Discord). Se uma falta,
 * considera "consistente" (não há o que comparar ainda).
 */
export function nicksConsistent(src: IdentitySources): boolean {
  const steam = norm(src.steamPersona);
  const discord = norm(src.discordUsername);
  if (!steam || !discord) return true;
  return steam === discord;
}

// Caractere de controle ou invisível (espaço de largura zero, marca de direção, hífen suave).
const INVISIVEL = /[\p{Cc}\p{Cf}]/gu;
// Nome com cara de site: propaganda de aposta e afins na persona da Steam.
const CARA_DE_SITE = /(https?:\/\/|www\.)|[\p{L}\p{N}-]+\.(com|net|org|gg|bet|io|br|tv|me|xyz|site|online|live|app|win|vip|club|top|cc|co|pro|ru)\b/iu;

/**
 * O nick que a pessoa ganha ao ligar a Steam (PPA, 01/12/2026: "eu gostaria muito que o usuario atualizasse o
 * nick automaticamente pro nick da steam quando ele sincroniza a steam ao inves do nick do discord pq a criaçao
 * da conta é feita pelo discord"). Cópia de uma vez, na hora de ligar: trocar a persona depois não muda o nick,
 * o que mantém o motivo do Discord primeiro (a persona é trocada para se esconder). null quando o nome não
 * serve (curto, longo, sem letra, com cara de site): fica o nick de antes.
 */
export function nickDaSteam(persona: string | null | undefined): string | null {
  const nome = (persona ?? "").normalize("NFC").replace(INVISIVEL, "").replace(/\s+/g, " ").trim();
  const tamanho = [...nome].length;
  if (tamanho < 2 || tamanho > 32) return null;
  if (!/[\p{L}\p{N}]/u.test(nome) || CARA_DE_SITE.test(nome)) return null;
  return nome;
}

/** Mensagem de instrução quando os nicks divergem (null se consistente). */
export function identityWarning(src: IdentitySources): string | null {
  if (nicksConsistent(src)) return null;
  return "Seu nick na Steam e no Discord estão diferentes. No FORMULADOTA o anonimato não é permitido — use o MESMO nome em todas as redes. Sincronize seu nick.";
}
