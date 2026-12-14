// Simulador exclusivamente local. Nenhuma requisição ao Mercado Pago.
import assert from "node:assert/strict";
const site = "https://checkout-fixture.invalid:3443";
const cards = new Map();
const payments = new Map();
let seq = 30000;
const date = () => new Date().toISOString();

export async function fixtureProvider(req, res, path) {
  const json = (body, status = 200) => { res.writeHead(status, {"Content-Type":"application/json"}); res.end(JSON.stringify(body)); };
  const read = async () => { let body=""; for await(const chunk of req) body+=chunk; return JSON.parse(body); };
  try {
    if (path.pathname === "/fixture/advance" && req.method === "POST") {
      const {email, phase}=await read();
      const card=[...cards.values()].find(v=>v.email===email);
      const pix=[...payments.values()].find(v=>v.email===email);
      assert(card || pix);
      if(card) {
        assert(phase==="authorized" || phase==="approved");
        card.public.status="authorized";
        if(phase==="approved" && !card.charge) {
          const id=++seq;
          card.charge={id:++seq,preapproval_id:card.public.id,payment:{id,status:"approved"},transaction_amount:card.public.auto_recurring.transaction_amount};
          payments.set(String(id),{public:{id,status:"approved",currency_id:"BRL",transaction_amount:card.charge.transaction_amount,live_mode:false,date_approved:date()}});
        }
      } else {
        assert.equal(phase,"approved");
        pix.public.status="approved";pix.public.date_approved=date();
      }
      if(phase==="approved") return json(card
        ? {type:"subscription_authorized_payment",id:String(card.charge.id)}
        : {type:"payment",id:String(pix.public.id)});
      return json({ok:true});
    }
    if(req.headers.authorization!=="Bearer TEST-formuladota-offline-only")return json({error:"fixture credential required"},403);
    if(path.pathname==="/fixture/mp/preapproval" && req.method==="POST") {
      const body=await read();
      const back=new URL(body.back_url);
      assert.equal(back.origin,site); assert.equal(back.pathname,"/planos"); assert(back.searchParams.has("assinatura"));
      assert.match(body.payer_email,/@local.invalid$/); assert.equal(body.status,"pending");
      assert.equal(body.auto_recurring.currency_id,"BRL");
      assert.equal(body.auto_recurring.frequency,body.payer_email.includes("-anual")?12:1);
      const id="offline-card-"+(++seq);
      const item={id,status:"pending",external_reference:body.external_reference,auto_recurring:body.auto_recurring,sandbox_init_point:back.href};
      cards.set(id,{email:body.payer_email,public:item,charge:null});
      return json(item,201);
    }
    if(path.pathname.startsWith("/fixture/mp/preapproval/") && req.method==="GET") {
      const card=cards.get(path.pathname.split("/").at(-1));
      return card?json(card.public):json({},404);
    }
    if(path.pathname==="/fixture/mp/authorized_payments/search" && req.method==="GET") {
      const card=cards.get(path.searchParams.get("preapproval_id"));
      return json({results:card?.charge?[card.charge]:[]});
    }
    if(path.pathname.startsWith("/fixture/mp/authorized_payments/") && req.method==="GET") {
      const charge=[...cards.values()].map(x=>x.charge).find(x=>x && String(x.id)===path.pathname.split("/").at(-1));
      return charge?json(charge):json({},404);
    }
    if(path.pathname==="/fixture/mp/v1/payments" && req.method==="POST") {
      const body=await read();
      assert.equal(body.notification_url,site+"/api/webhooks/mercadopago");
      assert.match(body.payer.email,/@local.invalid$/);
      assert.equal(body.payment_method_id,"pix");
      const id=++seq;
      const payment={id,status:"pending",live_mode:false,currency_id:"BRL",external_reference:body.external_reference,transaction_amount:body.transaction_amount,date_of_expiration:body.date_of_expiration,
        point_of_interaction:{transaction_data:{qr_code:"FICTICIO-SEM-VALOR",qr_code_base64:""}}};
      payments.set(String(id),{email:body.payer.email,public:payment});
      return json(payment,201);
    }
    if(path.pathname==="/fixture/mp/v1/payments/search" && req.method==="GET") {
      return json({results:[...payments.values()].map(x=>x.public).filter(x=>x.external_reference===path.searchParams.get("external_reference"))});
    }
    if(path.pathname.startsWith("/fixture/mp/v1/payments/") && req.method==="GET") {
      const p=payments.get(path.pathname.split("/").at(-1));
      return p?json(p.public):json({},404);
    }
    return json({error:"chamada não prevista na fixture"},404);
  } catch(err) {
    console.error("Contrato da fixture:",err.message);
    return json({error:"contrato da fixture"},400);
  }
}
