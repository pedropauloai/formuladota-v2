import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assinarNoCartao, pagarNoPix } from "./actions";
import { syncCardSubscription } from "@/lib/battlepass/card";
import { toSubscriptionLike, type SubscriptionRow } from "@/lib/battlepass/server";
import { isBattlepassActive } from "@/lib/battlepass/state";
import { planoPriceCents, type Plano } from "@/lib/battlepass/plano";

const m = vi.hoisted(() => ({ sale: vi.fn(), from: vi.fn(), rpc: vi.fn(), notice: vi.fn(), token: "TEST-LOCAL-FIXTURE" }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/env", () => ({
  publicEnv: { NEXT_PUBLIC_SITE_URL: "https://checkout.fixture.invalid" },
  serverEnv: {},
  requireServerEnv: (name: string) => {
    if (name === "MP_ACCESS_TOKEN") return m.token;
    throw new Error("Sem credenciais no teste local");
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: {
  getUser: async () => ({ data: { user: { id: "11111111-1111-4111-8111-111111111111", email: "jogador@example.invalid" } } }),
} }) }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: m.from, rpc: m.rpc }) }));
vi.mock("@/lib/battlepass/flag", () => ({ battlepassVendaOn: m.sale }));
vi.mock("@/lib/queries/identities", () => ({ getIdentityMap: async () => new Map() }));
vi.mock("@/lib/loja/rate-limit", () => ({ allowRequest: () => true, clientIp: () => "" }));
vi.mock("@/lib/battlepass/notify", () => ({ notifyBattlepass: m.notice }));

const ID = "11111111-1111-4111-8111-111111111111";
const PRE = "preapproval-local";
const CHECKOUT = "https://pagamento.fixture.invalid/cartao";
const MP = "https://api.mercadopago.com";
type Row = Record<string, unknown>;
type Table = "subscriptions" | "subscription_payments";
const tabelas: Record<Table, Row[]> = { subscriptions: [], subscription_payments: [] };
const chamadas: { path: string; method: string; headers: Headers; body: unknown }[] = [];
const foraDaFixture: string[] = [];

function queryFixture(table: string) {
  if (table !== "subscriptions" && table !== "subscription_payments") throw new Error("Tabela não simulada: " + table);
  const rows = tabelas[table];
  let action: "select" | "insert" | "update" = "select";
  let values: Row = {};
  let filters: ((row: Row) => boolean)[] = [];
  let limit = Infinity;
  function run() {
    if (action === "insert") {
      const id = table === "subscriptions" ? "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" : "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
      const row = { id, status: "pendente", next_payment_date: null, cancelled_at: null, started_at: null, ...values };
      rows.push(row);
      return [row];
    }
    const found = rows.filter(row => filters.every(fn => fn(row))).slice(0, limit);
    if (action === "update") found.forEach(row => Object.assign(row, values));
    return found;
  }
  const q = {
    select: () => q,
    insert: (v: Row) => { action = "insert"; values = v; return q; },
    update: (v: Row) => { action = "update"; values = v; return q; },
    eq: (k: string, v: unknown) => { filters = [...filters,row => row[k] === v]; return q; },
    in: (k: string, list: unknown[]) => { filters = [...filters,row => list.includes(row[k])]; return q; },
    not: (k: string, op: string, v: unknown) => {
      if (op !== "is" || v !== null) throw new Error("Filtro não simulado");
      filters = [...filters,row => row[k] != null]; return q;
    },
    order: () => q,
    limit: (count: number) => { limit = count; return q; },
    returns: async () => ({ data: run(), error: null }),
    single: async () => ({ data: run()[0] ?? null, error: null }),
    then: (resolve: (v: { data: Row[]; error: null }) => void) => resolve({ data: run(), error: null }),
  };
  return q;
}

function ativa() {
  return isBattlepassActive(toSubscriptionLike(tabelas.subscriptions[0] as unknown as SubscriptionRow), new Date());
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("MP_ACCESS_TOKEN", m.token);
  tabelas.subscriptions.length = tabelas.subscription_payments.length = chamadas.length = foraDaFixture.length = 0;
  m.from.mockImplementation(queryFixture);
  m.sale.mockResolvedValue(true);
  m.notice.mockResolvedValue(undefined);
  m.rpc.mockImplementation(() => { throw new Error("Nenhuma função de pagamento deve ser chamada"); });
  // Não há fallback para fetch. Toda chamada externa é substituída por resposta local de teste.
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    const req = { method: init?.method ?? "GET", path: url.pathname, headers: new Headers(init?.headers), body: init?.body ? JSON.parse(String(init.body)) as unknown : null };
    chamadas.push(req);
    if (url.origin === MP && req.headers.get("authorization") === "Bearer " + m.token) {
      if (req.method === "POST" && req.path === "/v1/payments")
        return Response.json({ id: 9823123, status: "pending", point_of_interaction: { transaction_data: { qr_code: "PIX-FIXTURE-SEM-VALOR", qr_code_base64: "" } } });
      if (req.method === "POST" && req.path === "/preapproval")
        return Response.json({ id: PRE, status: "pending", sandbox_init_point: CHECKOUT, init_point: "https://somente-fixture.invalid" });
      if (req.method === "GET" && req.path === "/preapproval/" + PRE)
        return Response.json({ id: PRE, status: "authorized" });
      if (req.method === "GET" && req.path === "/authorized_payments/search" && url.searchParams.get("preapproval_id") === PRE)
        return Response.json({ results: [], paging: { total: 0, limit: 50, offset: 0 } });
    }
    foraDaFixture.push(req.method + " " + req.path);
    throw new Error("Requisição não simulada; nenhuma conexão foi aberta");
  });
});

afterEach(() => {
  const bloqueadas = [...foraDaFixture];
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  expect(bloqueadas).toEqual([]);
  expect(m.notice).not.toHaveBeenCalled();
  expect(m.rpc).not.toHaveBeenCalled();
});

const planos: [Plano, number][] = [["mensal", 1], ["anual", 12]];
describe.each(planos)("checkout local do plano %s", (plano, frequencia) => {
  it("gera um Pix pendente pelo adaptador real; retomar devolve o mesmo Pix sem contato novo", async () => {
    const primeira = await pagarNoPix(plano);
    expect(primeira).toMatchObject({ ok: true, pix: { plano, amountCents: planoPriceCents(plano), copiaECola: "PIX-FIXTURE-SEM-VALOR" } });
    expect(await pagarNoPix(plano)).toEqual(primeira);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]).toMatchObject({ method: "POST", path: "/v1/payments", body: { payment_method_id: "pix", transaction_amount: planoPriceCents(plano) / 100 } });
    expect(chamadas[0]?.headers.get("x-idempotency-key")).toBe("battlepass-pix-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    expect(tabelas.subscription_payments).toEqual([expect.objectContaining({ user_id: ID, status: "pendente", is_test: true, plano, amount_cents: planoPriceCents(plano) })]);
    expect(ativa()).toBe(false);
  });

  it("abre um cartão pendente, mas a autorização sem primeira cobrança não libera o acesso", async () => {
    expect(await assinarNoCartao(plano)).toEqual({ ok: true, url: CHECKOUT });
    expect(chamadas[0]).toMatchObject({ method: "POST", path: "/preapproval", body: {
      status: "pending", auto_recurring: { frequency: frequencia, frequency_type: "months", currency_id: "BRL", transaction_amount: planoPriceCents(plano) / 100 },
    } });
    expect(chamadas[0]?.headers.get("x-idempotency-key")).toBe("battlepass-preapproval-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    expect(tabelas.subscriptions[0]).toMatchObject({ user_id: ID, status: "pending", is_test: true, plano });
    expect(ativa()).toBe(false);
    const row = { ...tabelas.subscriptions[0] } as unknown as SubscriptionRow;
    expect(await syncCardSubscription(row)).toBe("nada");
    expect(tabelas.subscriptions[0]).toMatchObject({ status: "authorized", next_payment_date: null });
    expect(tabelas.subscription_payments).toHaveLength(0);
    expect(ativa()).toBe(false);
  });
});

it("não contata o provedor nem abre cobrança nova se o Battle Pass está fora de venda", async () => {
  m.sale.mockResolvedValue(false);
  expect(await pagarNoPix("mensal")).toEqual({ ok: false, error: "fora_de_venda" });
  expect(await assinarNoCartao("anual")).toEqual({ ok: false, error: "fora_de_venda" });
  expect(chamadas).toHaveLength(0);
  expect(tabelas.subscriptions).toHaveLength(0);
  expect(tabelas.subscription_payments).toHaveLength(0);
});
