// Carregado apenas pelo lançador no namespace offline, nunca no build do site.
if(process.env.MP_ACCESS_TOKEN!=="TEST-formuladota-offline-only" || process.env.NEXT_PUBLIC_SITE_URL!=="https://checkout-fixture.invalid:3443") throw Error("Contexto fictício obrigatório");
const originalFetch=globalThis.fetch.bind(globalThis);
globalThis.fetch=(input,init)=>{
  const url=new URL(typeof input==="string" || input instanceof URL ? input : input.url);
  if (url.origin==="https://api.mercadopago.com") {
    if(typeof input!=="string") throw Error("Formato não suportado neste ensaio");
    return originalFetch("http://127.0.0.1:8010/fixture/mp"+url.pathname+url.search,init);
  }
  if(url.hostname!=="127.0.0.1" && url.hostname!=="checkout-fixture.invalid") throw Error("Saída bloqueada no ensaio");
  return originalFetch(input,init);
};
