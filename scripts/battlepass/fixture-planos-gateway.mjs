import http from "node:http";
import { fixtureProvider } from "./fixture-checkout-provider.mjs";
http.createServer((req,res)=>{
  const p = new URL(req.url,"http://127.0.0.1");
  if (p.pathname.startsWith("/fixture/")) { void fixtureProvider(req,res,p); return; }
  const rule = [["/auth/v1",9999],["/rest/v1",3000]].find(([path])=>p.pathname.startsWith(path+"/"));
  if (!rule) {res.writeHead(404).end();return;}
  const [prefix,port]=rule;
  const headers={...req.headers}; delete headers.host;
  const out=http.request({hostname:"127.0.0.1",port,method:req.method,path:p.pathname.slice(prefix.length)+p.search,headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});
  out.on("error",()=>res.writeHead(502).end());
  req.pipe(out);
}).listen(8010,"127.0.0.1");
