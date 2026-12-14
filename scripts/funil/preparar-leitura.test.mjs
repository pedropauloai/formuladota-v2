import assert from "node:assert/strict";
import test from "node:test";
import { prepararConsulta } from "./preparar-leitura.mjs";

const inicio = "2026-12-14T03:07:00-03:00";
const fim = Date.parse("2026-12-21T06:07:00Z");

test("as duas consultas versionadas geram uma instrução parametrizada de leitura", () => {
  const semanal = prepararConsulta("semanal", inicio, fim);
  const youtube = prepararConsulta("youtube", inicio, fim);
  for (const { query, parameters } of [semanal, youtube]) {
    assert.match(query, /^with /);
    assert.match(query, /\$1::timestamptz/);
    assert.doesNotMatch(query, /;|:'inicio'/);
    assert.deepEqual(parameters, ["2026-12-14T06:07:00.000Z"]);
  }
  assert.match(semanal.query, /public\.site_pageviews/);
  assert.match(youtube.query, /utm_content = 'corrida_patrimonio'/);
});
test("não produz requisição antes de 168 horas completas", () => {
  assert.throws(() => prepararConsulta("semanal", inicio, fim - 1), /168 horas/);
});
test("rejeita consulta fora da lista, fuso ausente e entradas inválidas", () => {
  assert.throws(() => prepararConsulta("../segredos", inicio, fim), /semanal, youtube ou instagram/);
  assert.throws(() => prepararConsulta("semanal", "2026-12-14T03:07:00", fim), /com segundos e fuso/);
  assert.throws(() => prepararConsulta("youtube", "2026-99-14T03:07:00Z", fim), /instante válido/);
  assert.throws(() => prepararConsulta("youtube", "2026-02-30T03:07:00Z", fim), /instante válido/);
  assert.throws(() => prepararConsulta("youtube", inicio + "' OR true", fim), /ISO 8601/);
});

test("piloto de Reels só aceita a tupla do Instagram e não altera o YouTube", () => {
  const reel = prepararConsulta("instagram", inicio, fim);
  assert.deepEqual(reel.parameters, ["2026-12-14T06:07:00.000Z", "instagram", "organic_social", "relatorio_gratis", "reels_piloto"]);
  assert.match(reel.query, /utm_source = \$2 and v.utm_medium = \$3/);
  assert.match(reel.query, /utm_campaign = \$4 and v.utm_content = \$5/);
  assert.doesNotMatch(reel.query, /'youtube'|'corrida_patrimonio'|;/);
  assert.match(prepararConsulta("youtube", inicio, fim).query, /utm_content = 'corrida_patrimonio'/);
  assert.throws(() => prepararConsulta("instagram", inicio, fim - 1), /168 horas/);
});
