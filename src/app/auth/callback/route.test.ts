import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { exchange, client } = vi.hoisted(() => ({ exchange: vi.fn(), client: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: client }));

const origin = "https://formuladota.example";
const callback = (entries: Record<string,string>) => {
 const url = new URL("/auth/callback", origin);
 for (const [key, value] of Object.entries(entries)) url.searchParams.set(key,value);
 return new NextRequest(url,{headers:{cookie:"sb-fictitious-auth-token.0=old; site_layout=flat"}});
};
const location = (r: Response) => new URL(r.headers.get("location")!);

describe("retorno ao relatório após o Discord", () => {
 afterEach(() => vi.restoreAllMocks());
 beforeEach(() => {
  vi.resetAllMocks();
  client.mockResolvedValue({auth:{exchangeCodeForSession:exchange}});
  exchange.mockResolvedValue({error:null});
  vi.spyOn(console,"error").mockImplementation(()=>{});
 });
 it("retoma /minhas-partidas após trocar o código fictício", async () => {
  const response=await GET(callback({code:"offline-fixture",redirect_to:"/minhas-partidas"}));
  expect(response.status).toBe(307);
  expect(location(response).href).toBe(origin+"/minhas-partidas");
  expect(exchange).toHaveBeenCalledExactlyOnceWith("offline-fixture");
 });
 it("sem código não cria cliente ou sessão", async () => {
  expect(location(await GET(callback({redirect_to:"/minhas-partidas"}))).searchParams.get("error")).toBe("missing_code");
  expect(client).not.toHaveBeenCalled();
 });
 it("preserva o destino no único retry e não mexe nos cookies do site", async () => {
  exchange.mockResolvedValue({error:{message:"falha fictícia"}});
  const response=await GET(callback({code:"offline-fixture",redirect_to:"/minhas-partidas"}));
  const url=location(response);
  expect(url.pathname).toBe("/login");
  expect(url.searchParams.get("retry")).toBe("1");
  expect(url.searchParams.get("next")).toBe("/minhas-partidas");
  expect(response.cookies.get("sb-fictitious-auth-token.0")?.value).toBe("");
  expect(response.cookies.has("site_layout")).toBe(false);
 });
 it("na segunda falha devolve erro, sem repetir o login", async () => {
  exchange.mockResolvedValue({error:{message:"falha fictícia"}});
  const url=location(await GET(callback({code:"offline-fixture",redirect_to:"/minhas-partidas",retry:"1"})));
  expect(url.pathname).toBe("/");
  expect(url.searchParams.get("error")).toBe("exchange_failed");
  expect(exchange).toHaveBeenCalledOnce();
 });
});
