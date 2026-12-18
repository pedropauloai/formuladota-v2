"use client";

import { useState } from "react";
import styles from "./workshop.module.css";

const text = {
  pt: { title: "Temas em teste", profile: "Perfil", mini: "Miniperfil", ember: "Fortaleza da Brasa", tide: "Santuário da Maré", mist: "Turmalina da Névoa", sentinel: "Vigília do Âmbar", pause: "Pausar efeitos", play: "Animar efeitos", identity: "FORMULADOTA", name: "Guardião do Vale" },
  en: { title: "Theme workshop", profile: "Profile", mini: "Mini-profile", ember: "Ember Stronghold", tide: "Tide Sanctuary", mist: "Mist Tourmaline", sentinel: "Amber Vigil", pause: "Pause effects", play: "Animate effects", identity: "FORMULADOTA", name: "Valley Guardian" },
  es: { title: "Temas en prueba", profile: "Perfil", mini: "Miniperfil", ember: "Fortaleza de la Brasa", tide: "Santuario de la Marea", mist: "Turmalina de la Niebla", sentinel: "Vigilia del Ámbar", pause: "Pausar efectos", play: "Animar efectos", identity: "FORMULADOTA", name: "Guardián del Valle" },
} as const;
const themes = { profile: ["ember", "tide"], mini: ["mist", "sentinel", "ember", "tide"] } as const;
type WorkshopKind = keyof typeof themes;
type Theme = (typeof themes)[WorkshopKind][number];

export function ThemeWorkshop({ locale }: { locale: string }) {
  const t = text[locale === "en" || locale === "es" ? locale : "pt"];
  const [full, setFull] = useState<Theme>("ember");
  const [mini, setMini] = useState<Theme>("mist");
  const [paused, setPaused] = useState(false);
  function preview(kind: WorkshopKind, chosen: Theme, choose: (theme: Theme) => void) {
    return (
      <section className={styles[kind]} aria-label={t[kind]}>
        <h2>{t[kind]}</h2>
        <div className={styles.scene} data-theme={chosen}>
          {/* Local authenticated asset. Decorative and not part of the accessible label. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.atlas} alt="" src={chosen === "mist" || chosen === "sentinel" ? "/colecao/laboratorio-temas/arte?formato=mini" : "/colecao/laboratorio-temas/arte"} />
          <div className={styles.shade} aria-hidden="true" />
          <div className={styles.wisp} aria-hidden="true" />
          <div className={styles.identity}><small>{t.identity}</small><strong>{t.name}</strong></div>
        </div>
        <div className={styles.picks} role="group" aria-label={t[kind]}>
          {themes[kind].map((id) =>
            <button key={id} type="button" aria-pressed={chosen === id} onClick={() => choose(id)}>{t[id]}</button>
          )}
        </div>
      </section>
    );
  }
  return (
    <main className={styles.workshop} data-paused={paused}>
      <header className={styles.header}>
        <h1>{t.title}</h1>
        <button className={styles.motionToggle} type="button" onClick={() => setPaused(value => !value)}>{paused ? t.play : t.pause}</button>
      </header>
      <div className={styles.grid}>{preview("profile", full, setFull)}{preview("mini", mini, setMini)}</div>
    </main>
  );
}
