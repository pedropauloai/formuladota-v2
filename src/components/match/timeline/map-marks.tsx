// Os marcadores do mapa no desenho do D2Edge (web/src/components/ReplayViewer.tsx),
// em SVG no viewBox 0–100 do InstantMinimap.
//
// CORREÇÃO IMPORTANTE — "ícone oficial do minimapa" NÃO existe no CDN da Valve:
// o CDN dota_react (cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react)
// só serve ícones de herói, item e habilidade — o D2Edge também NÃO usa ícone
// oficial para Roshan/portais: ele DESENHA (anel tracejado + "Roshan", arco
// roxo do Twin Gate, "R"/"T"). É esse desenho que este arquivo porta. A rota
// dos ícones oficiais de verdade seria extrair os sprites do VPK do jogo
// (mesma fonte do scripts/dota/extrair-minimapa.py) — decisão do Pedro,
// fora desta fatia (ver APLICAR.md §9).
//
// O que este arquivo corrige (pedido do Pedro, 05/12):
// - Roshan: hoje é um círculo + ícone Shield do lucide ("só um escudo em volta
//   do círculo"). Vira o anel tracejado vermelho + rótulo "Roshan" da toca, e
//   o disco vermelho com "R" enquanto ele está vivo (o estado vem de roshanAt).
// - Portais (Twin Gates): hoje é um círculo + ícone Orbit do lucide. Vira o
//   arco roxo do D2Edge, nas posições medidas (data.minimap.portals).
// - Wards, prédios, mortes e lutas NÃO mudam aqui: o desenho atual já é o
//   equivalente em SVG do D2Edge (triângulo obs/sentry, quadrado de torre,
//   X da morte, anel da luta).
// - Tormentor, outpost, lotus, shrine, watcher e campos de neutros: os
//   componentes estão prontos, mas as POSIÇÕES ainda não existem no
//   TimelineData (no D2Edge elas vêm do static do .detl; o nosso .detl do
//   gem só tem os 36 prédios + 2 roshan_spawners). Fase 2, com o extrator
//   Manta — não inventar coordenada.

import { dicaEvento } from "@/lib/dota/dicas/alvo";
import type { MapPoint } from "@/lib/dota/timeline/types";

type At = (p: MapPoint) => { x: number; y: number };

const SEM_FOCO = { focavel: false } as const;

/** Rótulo pequeno sob um marcador, com contorno escuro (o mapLabel do D2Edge). */
function MapLabel({ x, y, color, children }: { x: number; y: number; color: string; children: string }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fontSize={2.4}
      fontWeight={600}
      fill={color}
      stroke="#000"
      strokeWidth={0.6}
      paintOrder="stroke"
      aria-hidden="true"
    >
      {children}
    </text>
  );
}

/** A cabeça do Roshan desenhada (chifres + olhos, em osso), centrada em (0,0): não há imagem oficial dele no CDN
 *  da Valve, então o ícone é um desenho — lê como criatura, não como letra. O mesmo no mapa e na legenda. */
export function RoshanHead() {
  return (
    <g>
      <path d="M-0.6,-0.7 Q-1.5,-1.1 -1.75,-1.95 Q-1.15,-1.35 -0.75,-0.6 Z" fill="#f5e6c8" />
      <path d="M0.6,-0.7 Q1.5,-1.1 1.75,-1.95 Q1.15,-1.35 0.75,-0.6 Z" fill="#f5e6c8" />
      <path d="M-1.05,0.1 C-1.05,-0.7 -0.55,-1.05 0,-1.05 C0.55,-1.05 1.05,-0.7 1.05,0.1 C1.05,0.9 0.55,1.35 0,1.35 C-0.55,1.35 -1.05,0.9 -1.05,0.1 Z" fill="#f5e6c8" />
      <circle cx="-0.4" cy="0.05" r="0.16" fill="#1a0505" />
      <circle cx="0.4" cy="0.05" r="0.16" fill="#1a0505" />
    </g>
  );
}

/**
 * O Roshan na toca: anel tracejado vermelho + rótulo (sempre), e o disco
 * vermelho com a cabeça dele desenhada por cima enquanto ele está vivo.
 * `state` é o de roshanAt (alive/maybe/dead); a posição é a toca ativa
 * (roshanPosAt).
 */
export function RoshanMark({ x, y, state, t }: { x: number; y: number; state: "alive" | "maybe" | "dead"; t: number }) {
  const opacity = state === "alive" ? 1 : state === "maybe" ? 0.6 : 0.35;
  return (
    <g opacity={opacity} {...dicaEvento({ tipo: "roshan", t }, SEM_FOCO)}>
      <circle cx={x} cy={y} r={2.9} fill="rgba(0,0,0,0.35)" stroke="#ff7b72" strokeWidth={0.55} strokeDasharray="1.1 0.85" vectorEffect="non-scaling-stroke" />
      {state === "alive" && (
        <>
          <circle cx={x} cy={y} r={2.1} fill="#b3261e" stroke="#000" strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          <g transform={`translate(${x} ${y})`}>
            <RoshanHead />
          </g>
        </>
      )}
      <MapLabel x={x} y={y + 4.4} color="#ff7b72">
        Roshan
      </MapLabel>
    </g>
  );
}

/**
 * Um Twin Gate: o arco roxo do D2Edge (dois postes e o topo curvo) com o
 * brilho embaixo. `p` é um dos pontos medidos de data.minimap.portals.
 */
export function TwinGateMark({ p, at }: { p: MapPoint; at: At }) {
  const { x, y } = at(p);
  const w = 2.0;
  const h = 2.5;
  return (
    <g {...dicaEvento({ tipo: "portal" }, SEM_FOCO)}>
      <ellipse cx={x} cy={y + h * 0.25} rx={w * 0.55} ry={h * 0.7} fill="rgba(196,162,255,0.35)" />
      <path
        d={`M${x - w},${y + h} L${x - w},${y - h * 0.2} Q${x},${y - h * 1.5} ${x + w},${y - h * 0.2} L${x + w},${y + h}`}
        fill="none"
        stroke="#c4a2ff"
        strokeWidth={0.7}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <MapLabel x={x} y={y + h + 2.2} color="#c4a2ff">
        Portal
      </MapLabel>
    </g>
  );
}

// --- Fase 2: prontos, sem posição no TimelineData ainda (ver o cabeçalho). ---

/** O Tormentor no ponto dele: anel tracejado roxo + disco com "T" enquanto vivo. */
export function TormentorMark({ x, y, alive }: { x: number; y: number; alive: boolean }) {
  return (
    <g opacity={alive ? 1 : 0.4}>
      <circle cx={x} cy={y} r={2.9} fill="rgba(0,0,0,0.35)" stroke="#d2a8ff" strokeWidth={0.55} strokeDasharray="1.1 0.85" vectorEffect="non-scaling-stroke" />
      {alive && (
        <>
          <circle cx={x} cy={y} r={2.1} fill="#d2a8ff" stroke="#000" strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          <text x={x} y={y + 0.85} textAnchor="middle" fontSize={2.6} fontWeight={700} fill="#000" aria-hidden="true">
            T
          </text>
        </>
      )}
      <MapLabel x={x} y={y + 4.4} color="#d2a8ff">
        Tormentor
      </MapLabel>
    </g>
  );
}

/** Um outpost: o losango dourado do D2Edge. */
export function OutpostMark({ x, y }: { x: number; y: number }) {
  const r = 1.35;
  return (
    <path
      d={`M${x},${y - r} L${x + r},${y} L${x},${y + r} L${x - r},${y} Z`}
      fill="#f2cc60"
      stroke="#000"
      strokeWidth={0.4}
      vectorEffect="non-scaling-stroke"
    />
  );
}

/** Uma Lotus Pool: o círculo rosa com o miolo branco. */
export function LotusMark({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={1.1} fill="#ff9bd2" stroke="#000" strokeWidth={0.4} vectorEffect="non-scaling-stroke" />
      <circle cx={x} cy={y} r={0.38} fill="#fff" />
    </g>
  );
}

/** Um Wisdom Shrine: a estrela azul de quatro pontas. */
export function ShrineMark({ x, y }: { x: number; y: number }) {
  const r = 1.5;
  const pts = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.38 : r;
    return `${x + Math.sin(a) * rr},${y - Math.cos(a) * rr}`;
  }).join(" ");
  return <polygon points={pts} fill="#7fd6ff" stroke="#000" strokeWidth={0.4} vectorEffect="non-scaling-stroke" />;
}

/** Um Watcher: o pontinho claro do D2Edge. */
export function WatcherMark({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r={0.45} fill="rgba(230,237,243,0.85)" stroke="#000" strokeWidth={0.3} vectorEffect="non-scaling-stroke" />;
}

/** Um campo de neutros: o quadrado dourado vazado (a ward é o triângulo cheio). */
export function CampMark({ x, y }: { x: number; y: number }) {
  const r = 0.85;
  return (
    <rect
      x={x - r}
      y={y - r}
      width={2 * r}
      height={2 * r}
      fill="rgba(255,215,0,0.18)"
      stroke="rgba(255,215,0,0.95)"
      strokeWidth={0.4}
      vectorEffect="non-scaling-stroke"
    />
  );
}
