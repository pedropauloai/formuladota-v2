const assert=require("node:assert/strict");
const {createServerClient}=require("@supabase/ssr");
const https=require("node:https");
const fs=require("node:fs");
const browser=new Map();
const supabase=createServerClient("http://127.0.0.1:8010",process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{
 cookies:{getAll:()=>Array.from(browser,([name,value])=>({name,value})),setAll:(all)=>all.forEach(({name,value})=>browser.set(name,value))}
});
const page=(plan,withSession)=>new Promise((resolve,reject)=>{
 const headers=withSession?{cookie:Array.from(browser,([k,v])=>k+"="+v).join("; ")}:{};
 const req=https.get("https://checkout-fixture.invalid:3443/planos?plano="+plan,{
  ca:fs.readFileSync("fixture.crt"),lookup:(_h,opts,cb)=>opts.all?cb(null,[{address:"127.0.0.1",family:4}]):cb(null,"127.0.0.1",4),headers
 },r=>{let html="";r.setEncoding("utf8");r.on("data",x=>html+=x);r.on("end",()=>resolve({status:r.statusCode,html}));});
 req.setTimeout(120000,()=>req.destroy(Error("timeout /planos")));req.on("error",reject);
});
(async()=>{
 const {data,error}=await supabase.auth.signInWithPassword({email:"comprador-checkout@local.invalid",password:"fixture-only-not-real-2026-X"});
 assert(!error&&data.session&&browser.size,"sessão fictícia com cookies");
 for(const plan of ["mensal","anual"]) {
   const guest=await page(plan,false);
   const buyer=await page(plan,true);
   assert.equal(guest.status,200,"visitante no HTTPS "+plan);
   assert.equal(buyer.status,200,"comprador no HTTPS "+plan);
   for(const attr of ["data-bp-assinar-cartao","data-bp-pagar-pix"]) {
     assert.match(guest.html,new RegExp('<a(?=[^>]*href="/login\\?next=)(?=[^>]*'+attr+'="'+plan+'")[^>]*>'),
       "visitante vai para login: "+attr+" "+plan);
     assert.match(buyer.html,new RegExp('<button(?=[^>]*'+attr+'="'+plan+'")[^>]*>'),
       "comprador autenticado recebe botão: "+attr+" "+plan);
   }
   console.log(plan+": HTTPS 200 (visitante e comprador); cartão e Pix exigem login e aparecem para o usuário fictício autenticado.");
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
