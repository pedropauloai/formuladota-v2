import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  notice: vi.fn(),
  email: vi.fn(),
  secret: "assinatura-local-ficticia",
  token: "TEST-LOCAL-FIXTURE",
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: m.from, rpc: m.rpc }) }));
vi.mock("@/lib/battlepass/notify", () => ({ notifyBattlepass: m.notice }));
vi.mock("@/lib/resend", () => ({
  sendSubscriptionCreatedEmail: m.email,
  sendSubscriptionRenewalEmail: m.email,
  sendPurchaseConfirmationEmail: m.email,
}));
vi.mock("@/lib/env", () => ({
  publicEnv: { NEXT_PUBLIC_SITE_URL: "https://site.invalid" },
  requireServerEnv: (name: string) => {
    if (name === "MP_WEBHOOK_SECRET") return m.secret;
    if (name === "MP_ACCESS_TOKEN") return m.token;
    throw new Error("Variável não permitida no teste local");
  },
}));

import { POST } from "./route";

type Row = Record<string, unknown>;
let db: PGlite;
const buyer = "00000000-0000-4000-8000-000000000001";
const otherBuyer = "00000000-0000-4000-8000-000000000002";
const sub = "00000000-0000-4000-8000-000000000003";
const pix = "00000000-0000-4000-8000-000000000004";
const preapproval = "fixture-preapproval";
const pay = 40011;
const authPay = 40022;
const requests = new Map<string, unknown>();
const unexpected: string[] = [];

// Apenas as operações PostgREST usadas pelos cenários. As consultas, restrições,
// gravações e RPCs abaixo executam no PostgreSQL em memória, sem rede.
function table(name: string) {
  if (!["subscriptions", "subscription_payments"].includes(name)) throw new Error("Tabela inesperada: " + name);
  let columns = "*";
  let patch: Row | undefined;
  const predicates: string[] = [];
  const args: unknown[] = [];
  const ident = (value: string) => {
    if (!/^[a-z_][a-z0-9_]*$/.test(value)) throw new Error("Coluna inesperada");
    return '"' + value + '"';
  };
  const param = (value: unknown) => "$" + args.push(value);
  async function run(single = false) {
    try {
      const where = predicates.length ? " where " + predicates.join(" and ") : "";
      const sql = patch
        ? "update " + name + " set " + Object.entries(patch).map(([k, v]) => ident(k) + "=" + param(v)).join(",") + where + " returning *"
        : "select " + columns + " from " + name + where;
      const { rows } = await db.query<Row>(sql, args);
      if (single && rows.length > 1) throw new Error("Consulta retornou mais de uma linha");
      return { data: single ? rows[0] ?? null : rows, error: null };
    } catch (error) {
      return { data: null, error: { message: String(error) } };
    }
  }
  const ops = {
    select(value: string) { columns = value.split(",").map((c) => ident(c.trim())).join(","); return ops; },
    update(value: Row) { patch = value; return ops; },
    eq(k: string, v: unknown) { predicates.push(ident(k) + "=" + param(v)); return ops; },
    in(k: string, values: unknown[]) { predicates.push(ident(k) + " in (" + values.map(param).join(",") + ")"); return ops; },
    not(k: string, op: string, value: unknown) {
      if (op !== "is" || value !== null) throw new Error("Filtro inesperado");
      predicates.push(ident(k) + " is not null"); return ops;
    },
    maybeSingle: () => run(true),
    then: (resolve: (result: Awaited<ReturnType<typeof run>>) => void) => run().then(resolve),
  };
  return ops;
}

function migration(file: string) {
  return readFileSync("supabase/migrations/" + file + ".sql", "utf8");
}

describe("confirmação local de pagamento do Battle Pass pelo webhook", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(
      "create role anon; create role authenticated; create role service_role;" +
      "create schema auth; create function auth.uid() returns uuid language sql as 'select null::uuid';" +
      "create function public.is_admin() returns boolean language sql as 'select false';" +
      "create function public.set_updated_at() returns trigger language plpgsql as 'begin new.updated_at = now(); return new; end';" +
      "create table profiles(id uuid primary key);" +
      "create table store_live_sessions(id uuid primary key); create table store_bookings(id uuid primary key);" +
      "create table level_thresholds(level int, total_xp int, shards_reward int);" +
      "create table progresso_extrato(origem text constraint progresso_extrato_origem_check check (origem = any(array['um','dois','tres','quatro','cinco'])));"
    );
    await db.exec(migration("008_subscriptions_mercadopago"));
    await db.exec("alter table subscriptions add column tier text not null default 'plus', add column provider text not null default 'mp';");
    await db.exec(migration("190_battlepass"));
    await db.exec(migration("250_battlepass_anual_e_bonus"));
    await db.query("insert into profiles values ($1), ($2)", [buyer, otherBuyer]);
  }, 20_000);

  afterAll(async () => { await db?.close(); });
  beforeEach(async () => {
    await db.exec("truncate subscriptions cascade");
    vi.clearAllMocks();
    requests.clear();
    unexpected.length = 0;
    m.from.mockImplementation(table);
    m.rpc.mockImplementation(async (name: string, params: Row) => {
      try {
        const names = name === "battlepass_pix_confirmar"
          ? ["p_payment_id", "p_mp_payment_id", "p_paid_cents", "p_gateway"]
          : name === "battlepass_cartao_cobranca"
            ? ["p_subscription_id", "p_authorized_payment_id", "p_mp_payment_id", "p_paid_cents", "p_paid_at", "p_next_payment_date", "p_gateway"]
            : null;
        if (!names) throw new Error("RPC inesperada: " + name);
        const sql = "select " + name + "(" + names.map((key, i) => key + " => $" + (i + 1)).join(",") + ") as value";
        const { rows } = await db.query<{value: unknown}>(sql, names.map((key) => params[key]));
        return { data: rows[0]?.value, error: null };
      } catch (error) {
        return { data: null, error: { message: String(error) } };
      }
    });
    vi.stubGlobal("fetch", async (input: string | Request | URL, init?: RequestInit) => {
      const href = input instanceof Request ? input.url : String(input);
      const method = init?.method ?? "GET";
      const credential = new Headers(init?.headers).get("Authorization");
      if (method !== "GET" || credential !== "Bearer " + m.token || !requests.has(href)) {
        unexpected.push(method + " " + href);
        throw new Error("A chamada não faz parte do cenário local");
      }
      return Response.json(requests.get(href));
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    expect(unexpected).toEqual([]);
    expect(m.email).not.toHaveBeenCalled();
  });

  const mp = (path: string, response: unknown) => requests.set("https://api.mercadopago.com" + path, response);
  async function event(type: string, id: string) {
    const requestId = "local-" + type;
    const ts = String(Math.floor(Date.now() / 1000));
    const manifest = "id:" + id + ";request-id:" + requestId + ";ts:" + ts + ";";
    const signature = createHmac("sha256", m.secret).update(manifest).digest("hex");
    const res = await POST(new NextRequest("https://site.invalid/api/webhooks/mercadopago?data.id=" + encodeURIComponent(id), {
      method: "POST",
      headers: { "x-request-id": requestId, "x-signature": "ts=" + ts + ",v1=" + signature },
      body: JSON.stringify({ id: "evento-local", type, action: type + ".updated", data: { id }, live_mode: false }),
    }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true });
  }
  async function provision(provider: "mp" | "pix", plan: string) {
    await db.query("insert into subscriptions (id,user_id,tier,provider,is_test,plano,mp_preapproval_id) values ($1,$2,'battlepass',$3,true,$4,$5)", [
      sub, buyer, provider, plan, provider === "mp" ? preapproval : null,
    ]);
  }
  async function ledger() {
    return (await db.query("select status, method, plano, paid_amount_cents, period_end, extract(epoch from (period_end-period_start))::int/86400 as dias from subscription_payments order by created_at")).rows;
  }
  async function expiry() {
    return (await db.query("select next_payment_date from subscriptions where id=$1", [sub])).rows[0];
  }
  async function active(id = buyer, test = true) {
    return (await db.query<{active:boolean}>("select battlepass_ativo($1,$2) as active", [id, test])).rows[0]?.active;
  }

  it.each([["mensal", 8990, 30], ["anual", 89900, 365]] as const)("Pix %s libera o período comprado só uma vez", async (plan, cents, days) => {
    await provision("pix", plan);
    await db.query("insert into subscription_payments (id,subscription_id,user_id,method,plano,amount_cents,is_test,mp_payment_id) values ($1,$2,$3,'pix',$4,$5,true,$6)", [
      pix, sub, buyer, plan, cents, String(pay),
    ]);
    const details = { id: pay, currency_id: "BRL", transaction_amount: cents / 100, external_reference: "battlepass-pix-" + pix, live_mode: false };
    mp("/v1/payments/" + pay, { ...details, status: "pending" });
    await event("payment", String(pay));
    expect(await active()).toBe(false);
    expect(m.notice).not.toHaveBeenCalled();
    mp("/v1/payments/" + pay, { ...details, status: "approved" });
    await event("payment", String(pay));
    const paid = await ledger();
    expect(paid).toEqual([expect.objectContaining({ status: "pago", method: "pix", plano: plan, paid_amount_cents: cents, dias: days })]);
    expect(await active()).toBe(true);
    expect(await active(otherBuyer)).toBe(false);
    expect(await active(buyer, false)).toBe(false);
    const expiryBefore = await expiry();
    await event("payment", String(pay));
    expect(await expiry()).toEqual(expiryBefore);
    expect(await ledger()).toEqual(paid);
    expect(m.notice).toHaveBeenCalledTimes(1);
    await db.query("update subscriptions set next_payment_date = now() - interval '1 minute' where id=$1", [sub]);
    expect(await active()).toBe(false);
  });

  it.each([["mensal", 4700, 31], ["anual", 59900, 366]] as const)("cartão %s só libera após a cobrança aprovada", async (plan, cents, days) => {
    await provision("mp", plan);
    const start = Date.now();
    const paidAt = new Date(start).toISOString();
    const next = new Date(start + days * 86_400_000).toISOString();
    const charge = { id: authPay, preapproval_id: preapproval, status: "processed", payment: { id: pay, status: "approved" } };
    const search = "/authorized_payments/search?preapproval_id=" + preapproval + "&limit=50";
    mp("/preapproval/" + preapproval, { id: preapproval, status: "authorized", next_payment_date: next });
    mp(search, { results: [] });
    await event("subscription_preapproval", preapproval);
    expect(await active()).toBe(false);
    expect(await ledger()).toEqual([]);
    expect(m.notice).not.toHaveBeenCalled();
    mp("/authorized_payments/" + authPay, charge);
    mp(search, { results: [charge] });
    mp("/v1/payments/" + pay, { id: pay, status: "approved", currency_id: "BRL", transaction_amount: cents / 100, date_approved: paidAt });
    await event("subscription_authorized_payment", String(authPay));
    const paid = await ledger();
    expect(paid).toEqual([expect.objectContaining({ status: "pago", method: "cartao", plano: plan, paid_amount_cents: cents, dias: days, period_end: new Date(next) })]);
    expect(await active()).toBe(true);
    expect(await active(otherBuyer)).toBe(false);
    expect(await active(buyer, false)).toBe(false);
    const expiryBefore = await expiry();
    await event("subscription_authorized_payment", String(authPay));
    expect(await expiry()).toEqual(expiryBefore);
    expect(await ledger()).toEqual(paid);
    expect(m.notice).toHaveBeenCalledExactlyOnceWith({
      kind: "assinou_cartao", userId: buyer, isTest: true, plano: plan, amountCents: cents,
    });
    await db.query("update subscriptions set next_payment_date = now() - interval '2 days' where id=$1", [sub]);
    expect(await active()).toBe(true);
    await db.query("update subscriptions set next_payment_date = now() - interval '4 days' where id=$1", [sub]);
    expect(await active()).toBe(false);
  });

  it("não libera acesso quando a validação aprovada do cartão chega sem fatura recorrente", async () => {
    await provision("mp", "mensal");
    const next = new Date(Date.now() + 31 * 86_400_000).toISOString();
    mp("/preapproval/" + preapproval, { id: preapproval, status: "authorized", next_payment_date: next });
    mp("/authorized_payments/search?preapproval_id=" + preapproval + "&limit=50", { results: [] });
    mp("/v1/payments/" + pay, {
      id: pay,
      status: "approved",
      currency_id: "BRL",
      transaction_amount: 1,
      description: "Recurring payment validation",
      external_reference: "battlepass-" + sub,
      live_mode: false,
    });

    await event("payment", String(pay));
    await event("subscription_preapproval", preapproval);
    expect(await active()).toBe(false);
    expect(await ledger()).toEqual([]);
    expect(m.notice).not.toHaveBeenCalled();
  });

  it("uma rodada de renovação usa a cobrança nova mais recente em um único aviso", async () => {
    await provision("mp", "mensal");
    await db.query("update subscriptions set status='authorized', next_payment_date = now() + interval '1 day' where id=$1", [sub]);
    const start = Date.now();
    const next = new Date(start + 31 * 86_400_000).toISOString();
    const charges = [
      { authorizedId: 40023, paymentId: 40013, amount: 59, approvedAt: new Date(start).toISOString() },
      { authorizedId: 40024, paymentId: 40012, amount: 47, approvedAt: new Date(start).toISOString() },
      { authorizedId: 40025, paymentId: 40014, amount: 63, approvedAt: new Date(start - 86_400_000).toISOString() },
    ];
    const invoices = charges.map(({ authorizedId, paymentId, amount, approvedAt }) => {
      mp("/v1/payments/" + paymentId, { id: paymentId, status: "approved", currency_id: "BRL", transaction_amount: amount, date_approved: approvedAt });
      return { id: authorizedId, preapproval_id: preapproval, status: "processed", payment: { id: paymentId, status: "approved" } };
    });
    mp("/preapproval/" + preapproval, { id: preapproval, status: "authorized", next_payment_date: next });
    const search = "/authorized_payments/search?preapproval_id=" + preapproval + "&limit=50";
    mp(search, { results: invoices });
    await event("subscription_preapproval", preapproval);
    const paid = await ledger();
    expect(paid).toHaveLength(3);
    mp(search, { results: invoices.toReversed() });
    await event("subscription_preapproval", preapproval);
    expect(await ledger()).toEqual(paid);
    expect(m.notice).toHaveBeenCalledExactlyOnceWith({
      kind: "renovou_cartao", userId: buyer, isTest: true, plano: "mensal", amountCents: 4700,
    });
  });
});

