// Eixo vertical dos gráficos do painel com números redondos: o passo é 1, 2, 2,5 ou 5 vezes uma potência
// de 10 (nunca menos que 1), e o topo é o múltiplo do passo logo acima do maior valor. Regra pura.

const BONITOS = [1, 2, 2.5, 5, 10];

export function eixo(maximo: number, faixas = 3): { topo: number; marcas: number[] } {
  if (!(maximo > 0)) return { topo: 1, marcas: [0] };
  const bruto = maximo / faixas;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo = Math.max(1, (BONITOS.find((b) => b * potencia >= bruto) ?? 10) * potencia);
  const topo = passo * Math.ceil(maximo / passo);
  const marcas = Array.from({ length: Math.round(topo / passo) + 1 }, (_, i) => Number((i * passo).toFixed(4)));
  return { topo, marcas };
}
