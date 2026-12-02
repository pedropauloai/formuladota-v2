// og:image da /liga (WhatsApp, Discord e redes): o título da página e os dois times da ilustração do balanceamento,
// com as medalhas reais e a chance de vitória, gerados por código com a mesma semente da página. Sem banco: a imagem
// não envelhece no cache das redes. Mesmo desenho do placar (/partida/historico/[id]/opengraph-image.tsx).

import { ImageResponse } from "next/og";
import { rankTierToDotaRank } from "@/lib/dota/rank-badges";
import { SEMENTE_PADRAO, balancear, jogadoresDeExemplo } from "@/lib/liga/divisao-exemplo";
import { BARLOW_500_WOFF_BASE64, BARLOW_CONDENSED_700_WOFF_BASE64 } from "./_fonts/barlow";

export const runtime = "nodejs";
// Gerada no pedido, como a do placar: no build ela buscaria as medalhas no site no ar, e um site fora do ar travaria o deploy.
export const dynamic = "force-dynamic";
export const alt = "A liga do FORMULADOTA volta grátis e 24 horas";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BASE = "https://www.formuladota.com.br";
const C = {
  bg: "#0B0C0F",
  panel: "#111317",
  borda: "#2a2f37",
  verde: "#00C466",
  vermelho: "#C42121",
  ouro: "#c8aa6e",
  texto: "#f5f5f5",
  apagado: "#9AA0A8",
};

function Time({ nome, cor, ranks }: { nome: string; cor: string; ranks: string[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontSize: 34, color: cor, letterSpacing: 1 }}>{nome}</div>
      <div style={{ display: "flex", gap: 8 }}>
        {ranks.map((rank, i) => (
          <div
            key={`${rank}-${i}`}
            style={{ display: "flex", width: 82, height: 82, alignItems: "center", justifyContent: "center", background: C.bg, border: `2px solid ${C.borda}`, borderRadius: 4 }}
          >
            <img src={`${BASE}/icons/dota-ranks/${rank}.png`} width={68} height={68} alt="" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function Image() {
  const b = balancear(jogadoresDeExemplo(SEMENTE_PADRAO));
  const escolhida = b.divisoes[b.escolhida]!;
  const rankDe = new Map(b.jogadores.map((j) => [j.id, rankTierToDotaRank(j.rankTier, null) ?? "herald"]));
  const pct = (n: number) => `${(n * 100).toFixed(1).replace(".", ",")}%`;
  const fonts = [
    { name: "Barlow Condensed", data: Buffer.from(BARLOW_CONDENSED_700_WOFF_BASE64, "base64"), weight: 700 as const, style: "normal" as const },
    { name: "Barlow", data: Buffer.from(BARLOW_500_WOFF_BASE64, "base64"), weight: 500 as const, style: "normal" as const },
  ];
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: C.bg, padding: 56, fontFamily: "Barlow", color: C.texto }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <img src={`${BASE}/brand/formuladota-mark.png`} width={48} height={48} style={{ borderRadius: 4 }} alt="" />
            <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontSize: 30, letterSpacing: 3 }}>FORMULADOTA</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontFamily: "Barlow Condensed", fontSize: 96, lineHeight: 0.9 }}>
            <div style={{ display: "flex" }}>A LIGA VOLTA</div>
            <div style={{ display: "flex", color: C.ouro }}>GRÁTIS E</div>
            <div style={{ display: "flex", color: C.ouro }}>24 HORAS</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 28, color: C.apagado, maxWidth: 520 }}>
            <div style={{ display: "flex" }}>Juntou 10 na fila, sai partida.</div>
            <div style={{ display: "flex", color: C.texto }}>Volta com 50 Sim. Vote na página.</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 26, padding: 32, background: C.panel, border: `2px solid ${C.borda}`, borderRadius: 6 }}>
          <Time nome="ILUMINADOS" cor={C.verde} ranks={escolhida.timeA.map((id) => rankDe.get(id)!)} />
          <Time nome="TEMIDOS" cor={C.vermelho} ranks={escolhida.timeB.map((id) => rankDe.get(id)!)} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "Barlow Condensed", fontSize: 28 }}>
              <div style={{ display: "flex", color: C.verde }}>{pct(b.chanceA)}</div>
              <div style={{ display: "flex", color: C.apagado }}>CHANCE DE VITÓRIA</div>
              <div style={{ display: "flex", color: C.vermelho }}>{pct(b.chanceB)}</div>
            </div>
            <div style={{ display: "flex", height: 12, borderRadius: 3, overflow: "hidden" }}>
              <div style={{ display: "flex", width: `${b.chanceA * 100}%`, background: C.verde }} />
              <div style={{ display: "flex", flex: 1, background: C.vermelho }} />
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts }
  );
}
