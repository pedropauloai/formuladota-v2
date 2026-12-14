// Gera apenas o corpo da requisição de leitura; não lê tokens nem faz chamadas.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const consultas = new Map([
  ["semanal", "relatorio-semanal.sql"],
  ["youtube", "piloto-youtube.sql"],
  ["instagram", "piloto-youtube.sql"],
]);

export function prepararConsulta(nome, inicio, agora = Date.now()) {
  const arquivo = consultas.get(nome);
  if (!arquivo) throw new Error("Use semanal, youtube ou instagram.");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/.test(inicio ?? "")) {
    throw new Error("Informe o instante de publicação com segundos e fuso em ISO 8601.");
  }
  const data = new Date(inicio);
  const textoLocal = inicio.slice(0, 19);
  const calendario = new Date(textoLocal + "Z");
  if (!Number.isFinite(+calendario) || calendario.toISOString().slice(0, 19) !== textoLocal
    || !Number.isFinite(+data) || +data + 168 * 3600_000 > agora) {
    throw new Error("Informe um instante válido com 168 horas completas.");
  }
  // O psql usa um envelope próprio; a API documenta SELECT parametrizado.
  const fonte = readFileSync(new URL(arquivo, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const corpo = fonte.match(/^(?:--[^\n]*\n)*begin read only;\nset local statement_timeout = '12s';\n\s*(with [\s\S]+);\ncommit;\s*$/i)?.[1];
  if (!corpo || corpo.includes(";") || corpo.split(":'inicio'").length !== 2) {
    throw new Error("Formato das consultas mantidas no repositório mudou. Revise antes de usar.");
  }
  let query = corpo.replace(":'inicio'", "$1");
  const parameters = [data.toISOString()];
  if (nome === "instagram") {
    // Reaproveita a consulta auditada do YouTube, com tupla fixa para o piloto de Reels.
    // Se o SQL base mudar, não enviar o corpo com critérios diferentes por engano.
    const tags = [
      ["utm_source = 'youtube'", "utm_source", "instagram"],
      ["utm_medium = 'organic'", "utm_medium", "organic_social"],
      ["utm_campaign = 'relatorio_gratis'", "utm_campaign", "relatorio_gratis"],
      ["utm_content = 'corrida_patrimonio'", "utm_content", "reels_piloto"],
    ];
    for (const [original, coluna, valor] of tags) {
      if (query.split(original).length !== 2) throw new Error("Filtro de campanha do SQL base mudou.");
      parameters.push(valor);
      query = query.replace(original, () => coluna + " = $" + parameters.length);
    }
  }
  return { query, parameters };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [, , nome, inicio, ...extras] = process.argv;
    if (extras.length) throw new Error("Use: node scripts/funil/preparar-leitura.mjs <semanal|youtube|instagram> <instante com fuso>");
    console.log(JSON.stringify(prepararConsulta(nome, inicio)));
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 2;
  }
}
