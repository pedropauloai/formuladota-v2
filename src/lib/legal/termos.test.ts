import { describe, expect, it } from "vitest";
import { BATTLEPASS, formatBrl } from "@/lib/battlepass/config";
import { TERMOS } from "./termos";

const battlepass = TERMOS.sections.find((s) => s.title === "Battlepass");
const texto = [...(battlepass?.paragraphs ?? []), ...(battlepass?.items ?? [])].join(" ");

describe("termos: seção do Battlepass", () => {
  it("existe", () => {
    expect(battlepass).toBeDefined();
  });

  it("cita o preço mensal e o anual da configuração, e nenhum outro valor em reais", () => {
    expect(texto).toContain(`${formatBrl(BATTLEPASS.priceCents)} por mês`);
    expect(texto).toContain(`${formatBrl(BATTLEPASS.annualCents)} por ano`);
    const valores = texto.match(/R\$\s?[\d.]+,\d{2}/g) ?? [];
    expect(new Set(valores)).toEqual(new Set([formatBrl(BATTLEPASS.priceCents), formatBrl(BATTLEPASS.annualCents)]));
  });

  it("diz quantas vezes o mensal o anual custa, pela configuração", () => {
    expect(texto).toContain(`O anual custa ${BATTLEPASS.annualCents / BATTLEPASS.priceCents} vezes o mensal`);
  });

  it("cita o bônus de Shards e o dia do primeiro crédito da configuração", () => {
    expect(texto).toContain(`${BATTLEPASS.bonusShards.toLocaleString("pt-BR")} Shards a cada 30 dias pagos`);
    expect(texto).toContain(`${BATTLEPASS.guaranteeDays + 1}º dia`);
    expect(texto).toContain(`Garantia de ${BATTLEPASS.guaranteeDays} dias`);
  });

  it("a garantia vale a cada nova assinatura, e não nas renovações (o mínimo do art. 49 do CDC)", () => {
    expect(texto).toContain("garantia vale a cada nova assinatura, e não nas renovações");
    expect(texto).not.toContain("uma vez por pessoa");
  });

  it("diz em uma linha que o bônus e a análise ao vivo começam no 8º dia de cada assinatura nova", () => {
    const linha = (battlepass?.items ?? []).filter((i) => i.includes(`${BATTLEPASS.guaranteeDays + 1}º dia de cada assinatura nova`));
    expect(linha).toHaveLength(1);
    expect(linha[0]).toMatch(/Shards/);
    expect(linha[0]).toMatch(/análise ao vivo/);
  });

  it("não promete ganho de MMR", () => {
    expect(texto).toContain("Não há garantia de vitória nem de ganho de MMR");
  });
});
