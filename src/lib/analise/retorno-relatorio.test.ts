import { describe, expect, it } from "vitest";
import { estadoDeAcesso } from "./acesso";
import { PAGINA_RELATORIO, rotaDepoisDoLoginParaRelatorio, VINCULAR_STEAM_PARA_RELATORIO } from "./retorno-relatorio";

const entrada = { chave:true, logado:true, assinante:false, temSteam:false, relatorios:0, temGratis:false };
describe("continuação do relatório grátis", () => {
  it("entra pelo Discord sem sair do contexto e só abre Histórico depois da Steam", () => {
    expect(PAGINA_RELATORIO).toBe("/minhas-partidas");
    expect(rotaDepoisDoLoginParaRelatorio(estadoDeAcesso({...entrada,logado:false}))).toBeNull();
    expect(rotaDepoisDoLoginParaRelatorio(estadoDeAcesso(entrada))).toBeNull();
    expect(rotaDepoisDoLoginParaRelatorio(estadoDeAcesso({...entrada,temSteam:true}))).toBe("/me?tab=conta");
    const steam = new URL(VINCULAR_STEAM_PARA_RELATORIO,"https://www.formuladota.com.br");
    expect(steam.pathname).toBe("/vincular/steam");
    expect(steam.searchParams.get("next")).toBe("/me?tab=conta");
  });
  it("mantém o mesmo caminho para assinantes e para quem já usou o relatório grátis", () => {
    expect(rotaDepoisDoLoginParaRelatorio(estadoDeAcesso({...entrada,assinante:true}))).toBeNull();
    expect(rotaDepoisDoLoginParaRelatorio(estadoDeAcesso({...entrada,assinante:true,temSteam:true}))).toBe("/me?tab=conta");
    expect(rotaDepoisDoLoginParaRelatorio(estadoDeAcesso({...entrada,temSteam:true,temGratis:true}))).toBe("/me?tab=conta");
  });
});
