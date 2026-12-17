import { readFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const dir = "scripts/cosmeticos/guardas/";
const candidato = dir + "acesso-catalogo.candidato.sql";
const ler = (f: string) => readFileSync("supabase/migrations/" + f + ".sql", "utf8");
function entre(sql: string, inicio: string, fim: string) {
  const a = sql.indexOf(inicio);
  const b = sql.indexOf(fim);
  if (a < 0 || b <= a) throw new Error("Rever início e fim da seleção de migrações");
  return sql.slice(a, b);
}
const alex = randomUUID();
const bia = randomUUID();
const inedita = randomUUID();
const conquistavel = randomUUID();
const arquivada = randomUUID();
let db: PGlite;
type Estoque = { id: string; slug: string };
type Resultado = { ok: boolean; motivo?: string; saldo?: number; preco?: number };
let antes: { slug: string; preco: number | null }[];
let ring: string;
let fundo: string;
const dadosAntes = (db: PGlite) => db.query<{
  niveis: unknown; extrato: unknown; posse: unknown; equipado: unknown;
}>(`
  select (select jsonb_agg(to_jsonb(x) order by user_id) from public.user_levels x) niveis,
         (select jsonb_agg(to_jsonb(x) order by id) from public.progresso_extrato x) extrato,
         (select jsonb_agg(to_jsonb(x) order by id) from public.user_cosmetics x) posse,
         (select jsonb_agg(to_jsonb(x) order by user_id,slot) from public.user_equipped x) equipado`);
const carteira = async () => (await dadosAntes(db)).rows[0]!;

async function como(papel: "anon" | "authenticated" | "service_role", uid = "") {
  await db.exec("reset role; set local role " + papel);
  await db.query("select set_config('lab.uid',$1,true)", [uid]);
}
async function catalogo(ids: string[]) {
  return (await db.query<Estoque>("select id,slug from public.cosmetics where id = any ($1::uuid[]) order by slug", [ids])).rows;
}
const equipar = (p: string) => db.query("select public.equip_cosmetic($1::uuid)", [p]);
async function rejeitar(operacao: () => Promise<unknown>, mensagem: RegExp) {
  await db.exec("savepoint checagem");
  try { await expect(operacao()).rejects.toThrow(mensagem); }
  finally { await db.exec("rollback to checagem; release checagem"); }
}
const trocar = async (p: string) => (await db.query<{ resultado: Resultado }>(
  "select public.shards_trocar_por_cosmetico($1::uuid,$2::uuid) as resultado", [alex,p]
)).rows[0]!.resultado;

beforeAll(async () => {
  // PGlite vazio: não usa rede, configuração, tokens ou projeto Supabase.
  db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('lab.uid',true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    create table public.profiles (id uuid primary key references auth.users);
  `);
  const m21 = ler("021_user_levels_phase8");
  await db.exec(m21.slice(0,m21.indexOf("create table if not exists xp_events")));
  for (const arquivo of ["080_cosmetics_foundation", "081_cosmetics_harden", "082_profile_theme_backgrounds", "151_ring_effects_cosmetics"])
    await db.exec(ler(arquivo));
  await db.exec(entre(ler("218_progresso_extrato"), "-- 1. O extrato", "-- 3. A porta"));
  const m224 = ler("224_loja_de_shards");
  for (const [inicio,fim] of [[3,5],[7,9],[14,15],[18,19]]) await db.exec(entre(m224,"-- "+inicio+". ","-- "+fim+". "));
  await db.exec(`
    grant select on public.cosmetics, public.user_equipped to anon, authenticated;
    grant select on public.user_cosmetics to authenticated;
    grant insert,update on public.cosmetics,public.user_equipped,public.user_cosmetics to authenticated;
    revoke execute on function public.equip_cosmetic(uuid), public.unequip_slot(text) from public, anon;
  `); // O último REVOKE espelha somente o recorte de cosméticos da migration 164.
  await db.query("insert into auth.users values ($1),($2)", [alex,bia]);
  await db.exec("insert into public.profiles select id from auth.users");
  await db.query("select public.conceder_progresso($1,0,10000,'marco','lab:alex','Lab')", [alex]);
  await db.query("select public.conceder_progresso($1,72050,10000,'quiz','lab:bia','Lab')", [bia]);
  antes = (await db.query<{ slug: string; preco: number | null }>(
    "select slug,public.shards_preco_do_cosmetico(rarity,requirement) preco from public.cosmetics where active order by slug")).rows;
  ring = (await db.query<Estoque>("select id,slug from cosmetics where slug='ring_tier_aprendiz'")).rows[0]!.id;
  fundo = (await db.query<Estoque>("select id,slug from cosmetics where slug='bg_dota_01'")).rows[0]!.id;
  const base = await carteira();

  if (existsSync(candidato)) {
    const sql = readFileSync(candidato, "utf8");
    await expect(db.exec(sql)).rejects.toThrow(/execução fora do laboratório/);
    await db.exec("rollback; set lab.cosmeticos = '1'");
    // Homologação aborta atomicamente em catálogo já divergente. Não há dado real aqui.
    const desconhecida = randomUUID();
    await db.query("insert into public.cosmetics(id,slug,name,slot,requirement) values ($1,'lab_desconhecida','Lab','frame','{\"kind\":\"merito\"}')", [desconhecida]);
    await expect(db.exec(sql)).rejects.toThrow(/cosmético legado fora/);
    await db.exec("rollback");
    expect((await db.query("select column_name from information_schema.columns where table_name='cosmetics' and column_name='troca_shards'")).rows).toEqual([]);
    await db.query("delete from public.cosmetics where id=$1",[desconhecida]); // Fixture descartável.
    await db.query("update public.cosmetics set active=false where id=$1",[ring]);
    await db.query("insert into public.user_equipped(user_id,slot,cosmetic_id) values($1,'ring',$2)",[alex,ring]);
    await expect(db.exec(sql)).rejects.toThrow(/legado inativo sem posse/);
    await db.exec("rollback");
    await db.query("update public.cosmetics set active=true where id=$1", [ring]);
    await db.query("delete from public.user_equipped where user_id=$1 and slot='ring'",[alex]); // Fixture descartável.
    await db.exec(sql);
    expect(await carteira()).toEqual(base);
  }
  await db.query(`
    insert into public.cosmetics(id,slug,name,slot,rarity,requirement,asset_ref,active) values
    ($1,'lab_inedita','Rascunho','frame','raro','{"kind":"merito","minLevel":3}','{"kind":"solid","color":"brand"}',false),
    ($2,'lab_conquista','Conquista','frame','epico','{"kind":"merito","minLevel":6}','{"kind":"none"}',true),
    ($3,'lab_arquivada','Já era de Alex','frame','epico','{"kind":"locked"}','{"kind":"solid","color":"gold"}',false)
  `, [inedita,conquistavel,arquivada]);
  await db.query("select public.grant_cosmetic($1,$2,'lab')",[alex,arquivada]);
}, 15000);
beforeEach(async () => { await db.exec("reset role; begin"); });
afterEach(async () => { await db.exec("rollback; reset role"); });
afterAll(async () => { await db?.close(); });

describe("catálogo novo sem mudar acesso ou preço legado", () => {
  it("mantém os mesmos 36 registros e 27 preços; captura não se estende a itens novos", async () => {
    await db.exec("reset role");
    expect(antes).toHaveLength(36);
    expect(antes.filter(x => x.preco !== null)).toHaveLength(27);
    const depois = (await db.query(`
      select slug,case when troca_shards then public.shards_preco_do_cosmetico(rarity,requirement) end preco
      from public.cosmetics where active and slug not like 'lab\\_%' order by slug
    `)).rows;
    expect(depois).toEqual(antes);
    const item = (await db.query("select active,troca_shards from public.cosmetics where id=$1", [conquistavel])).rows[0];
    expect(item).toEqual({active:true,troca_shards:false});
  });

  it("visitante ou conta alheia não lê rascunho, arquivada ou posse privada", async () => {
    await como("anon");
    expect(await catalogo([inedita,arquivada])).toEqual([]);
    expect((await catalogo([conquistavel,ring,fundo])).map(x=>x.id)).toHaveLength(3);
    await como("authenticated",bia);
    expect(await catalogo([inedita,arquivada])).toEqual([]);
    expect((await db.query("select 1 from public.user_cosmetics where user_id = $1",[alex])).rows).toEqual([]);
    await como("authenticated",alex);
    expect(await catalogo([inedita,arquivada])).toEqual([{id:arquivada,slug:"lab_arquivada"}]);
  });

  it("dono pode trocar, desequipar e restaurar; público vê só o efeito já equipado", async () => {
    await como("authenticated",alex);
    await equipar(arquivada);
    await equipar(fundo);
    await db.exec("select public.unequip_slot('frame')");
    await equipar(arquivada);
    await como("anon");
    expect(await catalogo([arquivada])).toEqual([]);
    expect((await db.query("select * from public.visual_cosmetico_equipado($1)",[alex])).rows).toEqual(expect.arrayContaining([
      {slot:"frame",asset_ref:{kind:"solid",color:"gold"}},
      {slot:"profile_theme",asset_ref:{kind:"image",image:"/dota/backgrounds/bg-01.jpg"}}
    ]));
    expect((await db.query("select * from public.visual_cosmetico_equipado($1)",[bia])).rows).toEqual([]);
    await como("authenticated",bia);
    await rejeitar(() => equipar(arquivada), /cosmético inexistente/);
    await rejeitar(() => equipar(inedita), /cosmético inexistente/);
    await equipar(conquistavel); // O alto nível desbloqueia a conquista publicada, não o rascunho.
    await como("authenticated",alex);
    await rejeitar(() => equipar(conquistavel), /nível insuficiente/);
    await db.exec("reset role");
    await db.query("update public.user_equipped set cosmetic_id=$1 where user_id=$2 and slot='frame'", [inedita,bia]);
    await como("anon");
    expect((await db.query("select * from public.visual_cosmetico_equipado($1)",[bia])).rows).toEqual([]);
  });

  it("sem preço automático mesmo com nível baixo e saldo bastante", async () => {
    await db.exec("reset role");
    const base = await carteira();
    await como("service_role");
    for (const id of [inedita,conquistavel,arquivada,fundo])
      expect(await trocar(id)).toEqual({ok:false,motivo:"item"});
    await db.exec("reset role");
    expect(await carteira()).toEqual(base);
  });

  it("troca real da 224 continua debitando um único preço antigo e entrega equipagem", async () => {
    await como("service_role");
    expect(await trocar(ring)).toEqual({ok:true,saldo:9000,preco:1000});
    expect(await trocar(ring)).toEqual({ok:false,motivo:"tem"});
    await como("authenticated",alex);
    await equipar(ring);
    expect((await db.query("select slot from public.visual_cosmetico_equipado($1) where slot='ring'", [alex])).rows)
      .toEqual([{slot:"ring"}]);
    await db.exec("reset role");
    expect((await db.query("select xp,shards from public.progresso_extrato where user_id=$1 and origem='troca'", [alex])).rows)
      .toEqual([{xp:0,shards:-1000}]);
  });

  it("cliente não altera nem concede catálogo, posse, equipamento ou preço", async () => {
    await como("authenticated",alex);
    await rejeitar(() => db.query("select public.grant_cosmetic($1,$2,'lab')",[alex,inedita]), /permission denied/);
    await rejeitar(() => trocar(conquistavel), /permission denied/);
    await rejeitar(() => db.query("insert into public.user_cosmetics(user_id,cosmetic_id) values ($1,$2)",[alex,inedita]), /row-level security/);
    await rejeitar(() => db.query("insert into public.user_equipped(user_id,slot,cosmetic_id) values ($1,'badge',$2)",[alex,inedita]), /row-level security/);
    const ativa = await db.query("update public.cosmetics set active=true where id=$1 returning id",[inedita]);
    expect(ativa.rows).toEqual([]);
    await como("anon");
    await rejeitar(() => equipar(inedita), /permission denied/);
  });
});
