import { useId } from "react";
import s from "./aro.module.css";

export type Modelo = "aco" | "mare" | "tracado" | "coroa" | "forja" | "dourada" | "mistica";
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
  const faiscas = (modelo === "tracado" || modelo === "mistica") && preset === "faiscas";
  const pulso = modelo === "tracado" && preset === "pulso";
  const coroa = modelo === "coroa" || modelo === "mistica";

  return (
    <svg className={s.aro} viewBox="0 0 128 128" fill="none" aria-hidden="true" focusable="false" data-aro={modelo} data-aro-feitio={equipado ? "equipado" : undefined}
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
        </g>
      ))}
      {coroa && <Diadema metal={metal} />}
      {modelo === "mistica" && <Gemas metal={metal} />}
      {ativo && pulso && <path d={TRILHO} strokeWidth="2" stroke="var(--claro)" className={s.pulso} data-tracado-pulso="" />}
      {ativo && !pulso && [0, 180].map((a) => (
        <g key={a} transform={`rotate(${a} 64 64)`} strokeLinecap="round">
          <path d={TRILHO} pathLength="100" className={s.rastro} strokeWidth="5" stroke="var(--lume)" data-tracado-feixe="" data-tracado-reflexo="" />
          <path d={TRILHO} pathLength="100" className={s.feixe} strokeWidth="2.7" stroke="var(--lume)" />
          <path d={TRILHO} pathLength="100" className={s.ponta} strokeWidth="2" stroke="var(--color-text-display)" data-tracado-nucleo="" />
        </g>
      ))}
      {ativo && faiscas && CANTOS.map((a) => (
        <g key={a} transform={`rotate(${a} 64 64)`} data-tracado-faisca="">
          <g className={a % 180 ? s.oposto : s.faisca}>
            <path d="M6 7 -7-9 3 6ZM9 5 6-9 7 4ZM5 10 -8 6 4 8Z" fill="var(--lume)" />
            <path d="M6 6 8-3 9 6 18 8 9 9 8 17 6 9-3 8Z" fill="var(--claro)" />
            <path d="M-4 2-7 0M0-7-2-11M-9 9H-12" stroke="var(--lume)" strokeLinecap="round" strokeWidth="1.6" />
          </g>
        </g>
      ))}
    </svg>
  );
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
