import { describe, expect, it } from "vitest";
import { medirRecorrencia } from "./admin-recorrencia";
import type { AdminPaymentRow, AdminSubscriptionRow } from "./admin-view";

const now = new Date("2026-12-14T04:00:00Z");
const prev = "2026-12-01T04:00:00Z";
const end = "2027-01-01T04:00:00Z";
const sub = (id: string, opts: Partial<AdminSubscriptionRow> = {}): AdminSubscriptionRow => ({
  id, user_id: id, status: "authorized", provider: "mp", tier: "battlepass", plano: "mensal",
  next_payment_date: end, started_at: prev, cancelled_at: null, is_test: false, created_at: prev, ...opts,
});
const pay = (id: string, opts: Partial<AdminPaymentRow> = {}): AdminPaymentRow => ({
  id, subscription_id: id, user_id: id, method: "cartao", status: "pago", plano: "mensal", amount_cents: 8990,
  paid_amount_cents: 4700, mp_payment_id: null, paid_at: prev, refund_requested_at: null,
  period_start: prev, period_end: end, is_test: false, ...opts,
});
const read = (s: AdminSubscriptionRow[], p: AdminPaymentRow[]) => medirRecorrencia(s, p, {assinaturas:s.length,pagamentos:p.length}, now);

describe("recorrência confirmada", () => {
  it("soma valor real, mensal mais anual normalizado, arredondando só no total", () => {
    expect(read([sub("a"),sub("b"),sub("c")], [
      pay("a"),pay("b",{plano:"anual",paid_amount_cents:59900}),pay("c",{plano:"anual",paid_amount_cents:59900}),
    ])).toEqual({estado:"confirmado",mrrCents:14683,pagantes:3,mensal:1,anual:2});
  });
  it("não atribui receita a cortesia, autorização sem comprovante, testes, reembolso e pagamento fora do período", () => {
    const ss = [sub("cortesia",{provider:"pix"}),sub("autorizou"),sub("teste",{is_test:true}),sub("reembolso"),sub("vencido"),sub("futuro"),sub("estranho")];
    const ps = [pay("teste",{is_test:true}),pay("reembolso",{status:"reembolsado"}),pay("vencido",{period_end:prev}),
      pay("futuro",{period_start:end,period_end:"2027-02-01T04:00:00Z"}),pay("estranho",{user_id:"outra-pessoa"})];
    expect(read(ss,ps)).toEqual({estado:"confirmado",mrrCents:0,pagantes:0,mensal:0,anual:0});
  });
  it("conta uma pessoa, pelo pagamento vigente mais recente, inclusive após cancelar renovação", () => {
    const ss=[sub("antigo",{user_id:"a"}),sub("novo",{user_id:"a",status:"cancelled",cancelled_at:"2026-12-13T04:00:00Z"})];
    const ps=[pay("antigo",{user_id:"a"}),pay("novo",{user_id:"a",paid_at:"2026-12-12T04:00:00Z",paid_amount_cents:8990})];
    expect(read(ss,ps)).toEqual({estado:"confirmado",mrrCents:8990,pagantes:1,mensal:1,anual:0});
  });
  it("usa o pagamento vigente mais recente mesmo com um empate antigo, em qualquer ordem", () => {
    const antiga = pay("a", { paid_amount_cents: 4700 });
    const alternativa = pay("a", { paid_amount_cents: 5900 });
    const nova = pay("a", { paid_at: "2026-12-12T04:00:00Z", paid_amount_cents: 8990 });
    const esperado = { estado: "confirmado", mrrCents: 8990, pagantes: 1, mensal: 1, anual: 0 };
    for (const ordem of [[antiga, alternativa, nova], [alternativa, antiga, nova], [antiga, nova, alternativa],
      [alternativa, nova, antiga], [nova, antiga, alternativa], [nova, alternativa, antiga]]) {
      expect(read([sub("a")], ordem)).toEqual(esperado);
    }
  });

  it("não confirma receita se o empate for no pagamento mais recente", () => {
    const anterior = pay("a");
    const paid_at = "2026-12-12T04:00:00Z";
    const uma = pay("a", { paid_at, paid_amount_cents: 8990 });
    const outra = pay("a", { paid_at, paid_amount_cents: 9990 });
    expect(read([sub("a")], [uma, anterior, outra])).toEqual({ estado: "indisponivel" });
    expect(read([sub("a")], [outra, anterior, uma])).toEqual({ estado: "indisponivel" });
    expect(read([sub("a")], [uma, anterior, uma])).toEqual({
      estado: "confirmado", mrrCents: 8990, pagantes: 1, mensal: 1, anual: 0,
    });
  });

  it("não exibe estimativa como receita exata com leitura truncada ou valor em falta", () => {
    expect(medirRecorrencia([sub("a")],[],{assinaturas:2,pagamentos:0},now)).toEqual({estado:"indisponivel"});
    expect(read([sub("a")],[pay("a",{paid_amount_cents:null})])).toEqual({estado:"indisponivel"});
    expect(read([sub("a")],[pay("a"),pay("a",{paid_amount_cents:8990})])).toEqual({estado:"indisponivel"});
  });
});
