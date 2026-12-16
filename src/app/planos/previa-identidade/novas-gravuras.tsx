/** Silhuetas distintas mesmo nos 24 px do miniperfil. Todas usam o metal da coleção. */
type Metal = { metal: string };

function Mapa({ metal }: Metal) {
  return <>
    <path d="M5 22 34 9 67 20 98 7V80L68 95 35 84 5 97Z" fill={metal} stroke="#211912" strokeWidth="3" />
    <path d="M11 26 33 16 34 78 11 88Z" fill="#844a26" />
    <path d="M35 16 66 26 66 88 35 78Z" fill="#efe0b5" />
    <path d="M68 26 92 16 92 77 68 88Z" fill="#ae7336" />
    <path d="M12 64 30 39 36 46 45 35 63 62 42 53 33 57 23 52Z" fill="#392725" opacity=".6" />
    <path d="M17 76Q28 61 47 67T76 46" stroke="#3c2021" strokeDasharray="5 4" strokeWidth="4" fill="none" />
    <path d="M66 47 63 22 72 9 81 20 96 16 84 31 88 44 76 40Z" fill="#8e2115" stroke={metal} strokeWidth="2" />
    <path d="M65 23 77 29 66 45 70 29Z" fill="#ed4a24" />
    <path d="M72 10 76 28 95 17 80 21Z" fill="#fff2c2" />
    <path d="M15 69 21 75 15 81 9 75Z" fill="#ffb360" />
  </>;
}

function Farol({ metal }: Metal) {
  return <>
    <path d="M52 3 94 35 89 68 52 100 15 68 10 35Z" fill="#091b27" stroke={metal} strokeWidth="3" />
    <path d="M52 17 62 65 71 72H33L42 65Z" fill={metal} />
    <path d="M54 34 63 68H54Z" fill="#574126" />
    <path d="M50 36 48 62 44 65Z" fill="#fff5d1" />
    <path d="M9 34 43 24V36L12 42ZM95 34 61 24V36L92 42Z" fill="#48dbaa" />
    <path d="M52 8 70 27 52 46 34 27Z" fill="#08372f" stroke={metal} strokeWidth="3" />
    <path d="M52 12 57 23 83 27 57 30 52 42 47 30 21 27 47 23Z" fill="#8affe0" />
    <path d="M52 19 58 27 52 35 46 27Z" fill="#fffdf4" />
    <path d="M3 53Q22 76 42 68T77 62Q65 63 58 71Q22 92 3 53" fill="#00a889" />
    <path d="M7 57Q24 79 47 67Q60 60 77 62Q58 62 48 71Q19 84 7 57" fill="#a7ffef" />
    <path d="M28 76Q47 93 63 76T102 57Q85 59 73 77Q47 108 28 76" fill="#4acfc9" stroke="#061623" strokeWidth="2" />
    <path d="M31 78Q46 88 63 76T99 57Q83 58 65 77T31 78" fill="#e4fff4" />
  </>;
}

function Funcoes({ metal }: Metal) {
  return <>
    {[0, 72, 144, 216, 288].map((giro) => (
      <g key={giro} transform={`rotate(${giro} 52 52)`}>
        <path d="M52 2 69 24 53 55 34 24Z" fill="#22142e" stroke="#0d0c15" strokeWidth="2" />
        <path d="M52 2 69 24 57 40 59 23 52 11 43 23 46 40 34 24Z" fill={metal} />
        <path d="M52 11 62 23 52 41 42 23Z" fill="#8531ac" />
        <path d="M52 11 52 26 42 23Z" fill="#f4dbff" />
        <path d="M52 11 62 23 52 26Z" fill="#d77aff" />
        <path d="M52 26 52 41 42 23Z" fill="#bc5be4" />
        <path d="M73 17 70 39 65 43Z" fill={metal} />
      </g>
    ))}
    <path d="M52 36 68 47 62 65H42L36 47Z" fill={metal} stroke="#211229" strokeWidth="3" />
    <path d="M52 41 63 49 52 58 41 49Z" fill="#fff3db" />
  </>;
}

function Brasa({ metal }: Metal) {
  return <>
    <path d="M52 99Q4 82 17 35L31 51Q29 17 59 3Q51 29 70 42L77 23Q109 77 52 99Z" fill="#65111d" stroke={metal} strokeWidth="3" />
    <path d="M43 92Q11 74 17 37L27 61 36 54Q30 23 58 6Q44 33 62 45L71 56 78 30Q95 71 63 91Z" fill="#d13217" />
    <path d="M52 91Q24 77 35 48L45 60Q53 48 47 28Q78 52 70 67L80 58Q78 81 52 91Z" fill="#ff9528" />
    <path d="M53 90Q31 76 50 64L54 47Q77 78 53 90Z" fill="#fff6bc" />
    {[0, 1].map((lado) => (
      <g key={lado} transform={lado ? "translate(104 0) scale(-1 1)" : undefined}>
        <path d="M2 56Q20 73 40 73L52 96Q21 99 2 56Z" fill={metal} stroke="#46101a" strokeWidth="2" />
        <path d="M4 59Q20 72 40 73L43 79Q23 79 4 59Z" fill="#fff5c9" />
        <path d="M9 80 21 83 36 96 23 94Z" fill={metal} />
      </g>
    ))}
    <path d="M52 70 66 81 52 102 38 81Z" fill="#7e1020" stroke={metal} strokeWidth="3" />
    <path d="M52 74 61 81 52 87 43 81Z" fill="#ff6243" />
    <path d="M52 75 52 86 43 81Z" fill="#ffdfa2" />
  </>;
}

function Tempo({ metal }: Metal) {
  return <>
    <circle cx="52" cy="52" r="41" fill="#091636" stroke={metal} strokeWidth="4" />
    <circle cx="52" cy="52" r="34" stroke="#65aaf1" strokeWidth="5" strokeDasharray="2 7" fill="none" />
    {[0, 180].map((giro) => (
      <g key={giro} transform={`rotate(${giro} 52 52)`}>
        <path d="M21 6H83L77 16H27Z" fill={metal} stroke="#15172b" strokeWidth="2" />
        <path d="M28 17H76Q76 40 56 52H48Q28 40 28 17" fill="#14417c" stroke={metal} strokeWidth="3" />
        <path d="M32 21 46 21 48 47Q34 39 32 21" fill="#669ef9" />
        <path d="M32 21 40 21 41 34Z" fill="#daeefe" />
        <path d="M3 51 13 28 19 42 11 51 19 60 13 75Z" fill={metal} />
        <path d="M9 51 16 45 22 51 16 57Z" fill="#9bdeff" />
      </g>
    ))}
    <path d="M37 32H67L53 49V70L70 83H34L51 70V49Z" fill="#87f2fd" />
    <path d="M37 32H67L62 36H42ZM39 83 52 70 57 77Z" fill="white" />
    <path d="M52 42 56 49 67 52 56 55 52 64 48 55 37 52 48 49Z" fill="#ffedac" />
  </>;
}

export const novasGravuras = { mapa: Mapa, farol: Farol, funcoes: Funcoes, brasa: Brasa, tempo: Tempo };
