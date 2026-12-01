// Rótulo do pico no gráfico da chance de vitória, que desenha a chance dos Iluminados menos 50%. O pico negativo é
// a vantagem dos Temidos: o rótulo diz a chance deles, em vez de "0% Iluminados".

export function winProbPeakLabel(deviation: number, radiant: string, dire: string): string {
  if (deviation < 0) return `${Math.round((0.5 - deviation) * 100)}% ${dire}`;
  return `${Math.round((deviation + 0.5) * 100)}% ${radiant}`;
}
