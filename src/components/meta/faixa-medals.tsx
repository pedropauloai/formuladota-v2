// As medalhas oficiais de uma faixa (o par, ou o Imortal sozinho) ao lado do nome dela: no seletor de faixa da
// lista e da ficha e nos títulos da build. O nome vem escrito ao lado, então as imagens ficam fora do leitor de
// tela. A medalha desenha div: não vai dentro de <p>.

import { cn } from "@/lib/utils";
import { DotaRankMedal } from "@/components/ui/dota-rank-medal";
import { faixaMedals, type Faixa } from "@/lib/dota/hero-meta/faixas";

export function FaixaMedals({ faixa, className }: { faixa: Faixa; className?: string }) {
  return (
    <span aria-hidden="true" data-faixa-medalhas={faixa} className={cn("flex shrink-0 items-center -space-x-1.5", className)}>
      {faixaMedals(faixa).map((medal) => (
        <DotaRankMedal key={medal} rank={medal} size="xs" tooltip={false} />
      ))}
    </span>
  );
}
