import { useId } from "react";
import s from "./aro.module.css";

export type Modelo = "aco" | "mare" | "tracado" | "coroa" | "forja" | "dourada" | "mistica" | "cobre" | "gelo" | "raio" | "eclipse";
export type TracadoPreset = "pulso" | "feixe" | "faiscas";
type Props = {
  modelo: Modelo;
  ativo?: boolean;
  preset?: TracadoPreset;
  equipado?: boolean;
  /** Uma volta ao apontar ou focar. O loop fica reservado ao provador. */
  umaVolta?: boolean;
};
const CANTOS = [0, 90, 180, 270];
// Caminho único, do centro do primeiro chanfro aos demais em quartos iguais.
const TRILHO = "M8 8L12 4H116L124 12V116L116 124H12L4 116V12Z";

/** A camada fica atrás do anel de XP e não altera o enquadramento do avatar. */
export function Aro({ modelo, ativo = false, preset = "faiscas", equipado = false, umaVolta = false }: Props) {
  const id = useId();
  const metal = `url(#${id})`;
  const coroa = modelo === "coroa" || modelo === "mistica";

  return (
    <svg className={s.aro} viewBox="0 0 128 128" fill="none" aria-hidden="true" focusable="false" data-aro={modelo} data-aro-feitio={equipado ? "equipado" : undefined}
      data-aro-intensidade={ativo ? preset : undefined}
      data-aro-movimento={ativo ? umaVolta ? "uma-volta" : "loop" : undefined}
      data-moldura={equipado ? modelo : undefined}>
      <defs>
        <linearGradient id={id} x1=".1" y1="0" x2=".9" y2="1">
          <stop stopColor="var(--claro)" />
          <stop offset=".12" stopColor="var(--medio)" />
          <stop offset=".35" stopColor="var(--escuro)" />
          <stop offset=".52" stopColor="var(--claro)" />
          <stop offset=".64" stopColor="var(--medio)" />
          <stop offset=".84" stopColor="var(--escuro)" />
          <stop offset="1" stopColor="var(--claro)" />
        </linearGradient>
        {ativo && <radialGradient id={id + "-luz"}>
          <stop stopColor="var(--claro)" />
          <stop offset=".25" stopColor="var(--lume)" stopOpacity=".9" />
          <stop offset=".62" stopColor="var(--lume)" stopOpacity=".38" />
          <stop offset="1" stopColor="var(--lume)" stopOpacity="0" />
        </radialGradient>}
      </defs>
      <path d={TRILHO} stroke="var(--color-bg-deep)" strokeWidth="9" />
      <path d={TRILHO} stroke={metal} strokeWidth="6.5" data-aro-fechado="" />
      <path d={TRILHO} stroke="var(--escuro)" strokeWidth="4.7" />
      <path d={TRILHO} stroke="var(--fio)" strokeWidth={modelo === "aco" ? 1 : 2.5} />
      {CANTOS.map((a) => (
        <g key={a} transform={`rotate(${a} 64 64)`}>
          {modelo === "aco" && <path d="M3 16V10L10 3H19L17 6H12L6 12V14Z" fill={metal} />}
          {modelo === "mare" && <Barbatana metal={metal} />}
          {modelo === "tracado" && <>
            <path d="M-1 32V11L11-1H44L37 2H13L2 13V26Z" fill={metal} />
            <path d="M-1 22V11L11-1H27L23 2H13L2 13V18Z" fill="var(--fio)" />
            <path d="M3 11 11 3H16L13 5H11L3 13ZM19 0H33L31 1H18Z" fill="var(--claro)" />
            <path d="M38 8H49M51 8H53" stroke="var(--color-metal-iron)" />
          </>}
          {modelo === "forja" && <Chapa metal={metal} />}
          {modelo === "dourada" && <Gravacao metal={metal} />}
          {coroa && <Asa metal={metal} />}
          {modelo === "cobre" && <Rebite metal={metal} />}
          {modelo === "gelo" && <Geada metal={metal} />}
          {modelo === "raio" && <Bobina metal={metal} />}
          {modelo === "eclipse" && <Orbita metal={metal} />}
        </g>
      ))}
      {coroa && <Diadema metal={metal} />}
      {modelo === "mistica" && <Gemas metal={metal} />}
      {ativo && <Luz key={modelo + preset} preset={preset} brilho={`url(#${id}-luz)`} />}
    </svg>
  );
}

/** Dois núcleos em oposição. O trilho do metal guia a luz e o ângulo das faíscas.
 * Sem opt-in não montamos os elementos de luz ou partículas. */
function Luz({ preset, brilho }: { preset: TracadoPreset; brilho: string }) {
  return <>
    {preset === "pulso" && <path d={TRILHO} strokeWidth="2" stroke="var(--claro)" className={s.pulso} data-tracado-pulso="" />}
    {[0, 180].map((a) => (
      <g key={a} transform={`rotate(${a} 64 64)`} strokeLinecap="round">
        <path d={TRILHO} pathLength="100" className={s.rastro} strokeWidth="6" stroke="var(--lume)" data-tracado-feixe="" data-tracado-reflexo="" />
        <path d={TRILHO} pathLength="100" className={s.feixe} strokeWidth="3.4" stroke="var(--lume)" />
        <path d={TRILHO} pathLength="100" className={s.ponta} strokeWidth="1.7" stroke="var(--color-text-display)" data-tracado-nucleo="" />
        <g className={s.cometa} style={{ offsetPath: `path("${TRILHO}")` }} data-aro-cometa="">
          <ellipse rx="20" ry="10" fill={brilho} />
          <path d="M-27 0-3-1 0-4 1-1 7 0 1 1 0 4-2 1Z" fill="var(--color-text-display)" />
          <path className={s.centelha} d="M1 0-9-1-4-3Z M-8 4-14 2-11 1Z M-6-4-9-6-7-6Z" fill="var(--lume)" />
          {preset === "faiscas" && <path className={s.rajada} d="M0 0-8-5-3-4Z M-9-1-14-4-9-3Z M-4 2-10 1-5 0Z" fill="var(--lume)" />}
          <path className={s.limalha} d="M1 0-7-2-4-3Z M7-1 3-2 5-4Z" fill="var(--claro)" />
        </g>
      </g>
    ))}
    {CANTOS.map((a) => (
      <g key={a} transform={`rotate(${a} 64 64)`} data-tracado-faisca="">
        <g className={a % 180 ? s.oposto : s.faisca}>
          <circle cx="8" cy="8" r="12" fill={brilho} />
          <path d="M6 7-7-9 3 6ZM9 5 6-9 7 4ZM5 10-8 6 4 8Z" fill="var(--lume)" />
          <path d="M6 6 8-3 9 6 18 8 9 9 8 17 6 9-3 8Z" fill="var(--claro)" />
          {preset === "faiscas" && <path d="M-4 2-7 0M0-7-2-11M-9 9H-12" stroke="var(--lume)" strokeLinecap="round" strokeWidth="1.6" />}
        </g>
      </g>
    ))}
  </>;
}

function Rebite({ metal }: { metal: string }) {
  return <>
    <path d="M1 29V10L10 1H37L31 6H14L6 14V24Z" fill={metal} stroke="var(--escuro)" />
    <path d="M1 18V10L10 1H22L20 3H11L3 11V16Z" fill="var(--claro)" />
    <circle cx="9" cy="9" r="3.3" fill="var(--escuro)" stroke="var(--medio)" />
    <circle cx="9" cy="9" r="1.5" fill="var(--lume)" />
    <path d="M46 3H82" stroke={metal} strokeWidth="3" strokeDasharray="3 2" />
  </>;
}

function Geada({ metal }: { metal: string }) {
  return <>
    <path d="M-3 35-6 16-2 7-6-7 9-2 24-6 40-4 11 5 4 14Z" fill={metal} stroke="var(--escuro)" />
    <path d="M-6-7 6 0 9 9 0 5ZM9 2 27-9 24-3 46-6 19 1Z" fill="var(--lume)" />
    <path d="M-6-7 9 9 5 0ZM-3 25 1 7 2 13Z" fill="var(--medio)" />
    <path d="M-2-3 7 6 2 3ZM13 0 19-4 16-1Z" fill="var(--claro)" />
    <path d="M49 5 64-3 79 5 64 2Z" fill={metal} />
  </>;
}

function Bobina({ metal }: { metal: string }) {
  return <>
    <path d="M-4 42V16L16-4H46L38 0H20L0 20V32Z" fill="var(--escuro)" stroke={metal} />
    <path d="M1 25 3 14 12 5 24 2 18 9 10 11Z" fill="var(--medio)" />
    <path d="M-2 9 7-3 16-7 10 1 18-2 0 19 6 6Z" fill="var(--lume)" stroke="var(--escuro)" />
    <path d="M10-1 3 7 8 4 5 11 14 1 7 5Z" fill="var(--claro)" />
    <path d="M27 2 31-4H37L33 2ZM36 2 40-4H47L43 2ZM45 2 49-4H54L50 2Z" fill={metal} />
    <path d="M55 3 67-6 63 0 77-4 67 2" stroke="var(--lume)" strokeWidth="1.3" />
  </>;
}

function Orbita({ metal }: { metal: string }) {
  return <>
    <path d="M-10 33Q0 20-12 0L0 3-3-13 14-4 41-9 29-2Q7-3 1 16Z" fill={metal} stroke="var(--escuro)" />
    <path d="M-10 4 0 9-4 20ZM4 1 6-5 23-5Z" fill="var(--escuro)" />
    <path d="M14 2Q48-3 64-17 80-3 114 2L74-1 64 9 54-1Z" fill="var(--escuro)" stroke={metal} />
    <path d="M30 0 59-10 53-3ZM98 0 69-10 75-3Z" fill={metal} />
    <circle cx="64" cy="-4" r="9" fill="var(--escuro)" stroke="var(--lume)" strokeWidth="1.6" />
    <path d="M61-11A7 7 0 1 0 71-2Q61-3 61-11Z" fill={metal} />
    <path d="M64-21 66-17 64-13 62-17ZM0-6 5 0 1 6-4 0Z" fill="var(--claro)" />
  </>;
}

function Barbatana({ metal }: { metal: string }) {
  return <>
    <path d="M-4 39Q-1 19-12 5L-1 10Q1 2-4-8Q11-2 32-5Q21 4 13 4L5 12Q-2 21-4 39Z" fill="var(--escuro)" stroke={metal} />
    <path d="M-4-8Q5-2 32-5Q15 4 10 1L2 11Z" fill={metal} />
    <path d="M-9 8 1 14-3 28Q-4 14-9 8Z" fill="var(--medio)" />
    <path d="M-1-3 11 1 3 8Z" fill="var(--lume)" />
    <path d="M13 3Q40 6 49-3Q39 0 36-5Q36-1 27-1L22-2" stroke="var(--medio)" />
    <path d="M53 1 60-2 66 1 60 2Z" fill="var(--claro)" />
  </>;
}

function Asa({ metal }: { metal: string }) {
  return <>
    <path d="M-3 40Q0 24-12 6L-4 9-9-9 13-2Q26-1 42-7L38-1 23 4H12L4 12 0 30Z" fill="var(--escuro)" stroke={metal} />
    <path d="M-9-9 11-3Q23 1 42-7Q33 3 14 1L3 4Z" fill={metal} />
    <path d="M-9-9-3 10-5 5-12 5Q0 20-3 40L3 12 4 3Z" fill={metal} />
    <path d="M-4-4 9 0 1 9Z" fill="#550e14" stroke="var(--medio)" />
    <path d="M-3-3 8 0 3 2Z" fill="#ff9777" />
    <path d="M-3-3 3 2 1 7Z" fill="var(--color-brand-primary)" />
    <path d="M-10 7-6 9-2 18ZM15 0 40-6 29-1Z" fill="var(--claro)" />
    <path d="M18 9 26 7H37L22 10ZM0 57-4 64 0 71 3 64Z" fill={metal} />
  </>;
}

function Diadema({ metal }: { metal: string }) {
  return <g data-diadema="">
    {[1,-1].map((sign) => (
      <g key={sign} transform={`translate(64 0) scale(${sign} 1)`}>
        <path d="M0-21 8-8Q18-6 34-13L29-6 40-8 33-2 14 4 6 6 0 11Z" fill="var(--escuro)" stroke={metal} />
        <path d="M0-21 8-8 17-10 9-1 0 10ZM9-1 17-7 34-13 27-5ZM11 3 18-1 39-7 32-2Z" fill={metal} />
        <path d="M11 0 30-9 25-5ZM0-19 6-8 0-11" fill="var(--claro)" />
      </g>
    ))}
    <path d="M64-14 72-5 64 6 56-5Z" fill="#7a1619" stroke="var(--claro)" strokeWidth="1.3" />
    <path d="M64-13 71-5 64-2 57-5Z" fill="#f64a28" />
    <path d="M64-13V-2L57-5Z" fill="#ffa772" />
    <path d="M64-13 66-7 71-5 66-5 64 0 63-5 59-6 63-7Z" fill="var(--claro)" />
  </g>;
}

function Chapa({ metal }: { metal: string }) {
  return <>
    <path d="M-2 26V9L9-2H31L23 3H13L3 13V20Z" fill={metal} />
    <path d="M4 18V12L13 4H26L23 7H14L6 14Z" fill="var(--fio)" />
    <path d="M-2 12V9L9-2H13L1 10V26Z" fill="var(--escuro)" />
    <path d="M15 1H24L21 3H13Z" fill="var(--claro)" />
    <circle cx="8.5" cy="8.5" r="2.6" fill="var(--escuro)" stroke="var(--medio)" strokeWidth=".7" />
  </>;
}

function Gravacao({ metal }: { metal: string }) {
  return <>
    <path d="M0 25V10L10 0H38L30 4H13L4 13V23Z" fill={metal} />
    <path d="M6 20V15L15 6H41L34 10H17L10 17Z" fill="var(--escuro)" stroke={metal} />
    <path d="M44 1H54L49 5H40ZM57 1H65L60 5H53Z" fill={metal} />
    <path d="M4 13 13 4M22 1H34M28 9H33" stroke="var(--claro)" strokeWidth="1" strokeLinecap="round" />
    <path d="M13 9 16 6 19 9 16 12Z" fill="var(--fio)" />
  </>;
}

function Gemas({ metal }: { metal: string }) {
  return <>
    {[90, 180, 270].map((a) => (
      <g key={a} transform={`rotate(${a} 64 64)`}>
        <path d="M43 1H55L64-7 73 1H85L75 5H71L64 12 57 5H53Z" fill={metal} stroke="var(--escuro)" />
        <path d="M64-5 70 1 64 9 58 1Z" fill="var(--fio)" stroke="var(--claro)" strokeWidth=".9" />
        <path d="M64-4V6L59 1Z" fill="var(--lume)" />
      </g>
    ))}
  </>;
}
