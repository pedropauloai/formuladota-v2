// Gera apenas o corpo da requisição de leitura; não lê tokens nem faz chamadas.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const consultas = new Map([
  ["semanal", "relatorio-semanal.sql"],
  ["youtube", "piloto-youtube.sql"],
]);

export function prepararConsulta(nome, inicio, agora = Date.now()) {
  const arquivo = consultas.get(nome);
  if (!arquivo) throw new Error("Use semanal ou youtube.");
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
  return { query: corpo.replace(":'inicio'", "$1"), parameters: [data.toISOString()] };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [, , nome, inicio, ...extras] = process.argv;
    if (extras.length) throw new Error("Use: node scripts/funil/preparar-leitura.mjs <semanal|youtube> <instante com fuso>");
    console.log(JSON.stringify(prepararConsulta(nome, inicio)));
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 2;
  }
}
