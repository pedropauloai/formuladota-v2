import assert from "node:assert/strict";
import { createServerClient } from "@supabase/ssr";
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import https from "node:https";
const base="https://checkout-fixture.invalid:3443";
const local="http://127.0.0.1:8010";
const headers={apikey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,"content-type":"application/json"};
const certKey=execFileSync("openssl",["x509","-in","fixture.crt","-pubkey","-noout"]);
const key=execFileSync("openssl",["pkey","-pubin","-outform","DER"],{input:certKey});
const fingerprint=createHash("sha256").update(key).digest("base64");
const browser=await chromium.launch({executablePath:process.env.FD_CHROMIUM,headless:true,args:["--host-resolver-rules=MAP checkout-fixture.invalid 127.0.0.1","--no-proxy-server","--ignore-certificate-errors-spki-list="+fingerprint]});
const setPhase=async(email,phase)=>{
  const res=await fetch(local+"/fixture/advance",{method:"POST",headers,body:JSON.stringify({email,phase})});
  assert(res.ok,"mudança de estado fictícia");
  return await res.json();
};
const signingKey=process.env.FD_FIXTURE_WEBHOOK_SECRET;
const sendWebhook=({type,id})=>new Promise((resolve,reject)=>{
  assert(signingKey && /^\d+$/.test(id));
  const requestId=randomUUID();
  const timestamp=Math.floor(Date.now()/1000);
  const signature=createHmac("sha256",signingKey).update("id:"+id+";request-id:"+requestId+";ts:"+timestamp+";").digest("hex");
  const body=JSON.stringify({id,type,action:type==="payment"?"payment.updated":"updated",data:{id},live_mode:false});
  const req=https.request(base+"/api/webhooks/mercadopago?data.id="+id,{
    method:"POST",ca:readFileSync("fixture.crt"),
    lookup:(_h,opts,cb)=>opts.all?cb(null,[{address:"127.0.0.1",family:4}]):cb(null,"127.0.0.1",4),
    headers:{"Content-Type":"application/json","Content-Length":Buffer.byteLength(body),"x-request-id":requestId,"x-signature":"ts="+timestamp+",v1="+signature}
  },res=>{
    let json="";res.setEncoding("utf8");res.on("data",c=>json+=c);
    res.on("end",()=>{try{assert.equal(res.statusCode,200,"callback fictício: "+type);assert.equal(JSON.parse(json).received,true);resolve();}catch(e){reject(e);}});
  });
  req.setTimeout(25000,()=>req.destroy(Error("timeout no callback local")));req.on("error",reject);req.end(body);
});
try{
 for(const [method,plan] of [["card","mensal"],["pix","anual"],["card","anual"],["pix","mensal"]]){
  const email="comprador-"+method+"-"+plan+"@local.invalid";
  const password="checkout-only-FICTICIO-2026";
  const signup=await fetch(local+"/auth/v1/signup",{method:"POST",headers,body:JSON.stringify({email,password})});
  assert(signup.ok,"criar usuário para "+method+"/"+plan+" HTTP "+signup.status);
  const jar=new Map();
  const supabase=createServerClient(local,headers.apikey,{cookies:{getAll:()=>Array.from(jar,([name,value])=>({name,value})),setAll:xs=>xs.forEach(({name,value})=>jar.set(name,value))}});
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  assert(!error && data.session && jar.size,"login fictício");
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await context.addCookies(Array.from(jar,([name,value])=>({name,value,url:base,secure:true})));
  let page=await context.newPage();
  page.on("pageerror",err=>console.error("Aviso navegador:",err.message.slice(0,160)));
  page.on("response",res=>{
    if(res.request().method()==="POST" && new URL(res.url()).origin===base && !res.ok()) console.error("Ação no navegador: HTTP",res.status());
  });
  const visit=await page.goto(base+"/planos?plano="+plan,{timeout:110000});
  assert.equal(visit.status(),200);
  const attr=method==="card"?"data-bp-assinar-cartao":"data-bp-pagar-pix";
  const button=page.locator('button['+attr+'="'+plan+'"]').first();
  await Promise.all([page.waitForResponse(r=>r.request().method()==="POST" && new URL(r.url()).origin===base,{timeout:20000}),button.click({timeout:25000})]);
  if(method==="card"){
   await page.waitForURL(/assinatura=/,{timeout:18000});
   await page.locator('[data-bp-estado="aguardando_cartao"]').waitFor({timeout:18000});
   await setPhase(email,"authorized");
   await page.waitForTimeout(4500);
   assert.equal(await page.locator('[data-bp-estado="ativo"]').count(),0,"autorização não libera pagamento");
  }else{
   await page.locator('[data-bp-pix="'+plan+'"]').waitFor({timeout:15000});
   assert.equal(await page.locator('[data-bp-estado="ativo"]').count(),0,"Pix pendente não libera");
  }
  if(signingKey) await page.close(); // Sem polling enquanto o webhook processa o pagamento.
  const event=await setPhase(email,"approved");
  if(signingKey) {
    await sendWebhook(event);
    page=await context.newPage();
    const reopened=await page.goto(base+"/planos?plano="+plan);
    assert.equal(reopened.status(),200);
  }
  const active=page.locator('[data-bp-estado="ativo"][data-bp-plano-ativo="'+plan+'"]');
  await active.waitFor({timeout:23000});
  const expiry=await active.getAttribute("data-bp-ate");
  assert(Date.parse(expiry)>Date.now());
  if(signingKey) await sendWebhook(event); // Reentrega legítima do mesmo pagamento.
  await page.reload({timeout:30000});
  await active.waitFor();
  assert.equal(await active.getAttribute("data-bp-ate"),expiry);
  console.log(method+" / "+plan+(signingKey
    ? ": webhook fictício com página fechada; repetição não alterou a vigência."
    : ": clique, pendência sem acesso, pagamento fictício e acesso mantido após recarregar."));
  await context.close();
 }
} finally{await browser.close();}
