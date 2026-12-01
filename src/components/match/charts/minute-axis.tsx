// Os minutos embaixo de um gráfico de tempo, em HTML: o desenho estica para a largura e o texto não.

export function MinuteAxis({ minutes }: { minutes: number }) {
  if (minutes < 2) return null;
  const step = minutes > 60 ? 15 : 10;
  const ticks: number[] = [];
  for (let m = 0; m < minutes; m += step) ticks.push(m);
  return (
    <div aria-hidden="true" className="relative mt-1 h-4 font-body text-[0.7rem] tabular-nums text-text-faded">
      {ticks.map((m) => (
        <span key={m} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: `${(m / (minutes - 1)) * 100}%` }}>
          {m}:00
        </span>
      ))}
    </div>
  );
}
