import { expect, it } from "vitest";
import { heroAutoplayAllowed, heroSectionFromHash } from "./hero-panel-state";

function autoplay(hash="", state: Partial<{
  occluded: boolean; visible: boolean; large: boolean; reducedMotion: boolean;
  saveData: boolean; manual: boolean; hidden: boolean;
}> = {}) {
  const {occluded=false,visible=true,large=true,reducedMotion=false,saveData,manual=false,hidden=false}=state;
  return heroAutoplayAllowed(hash,occluded,visible,large,reducedMotion,saveData,manual,hidden);
}

it("permite autoplay na Visão Geral desktop sem restrições", () => {
  expect(heroSectionFromHash("")).toBeNull();
  expect(autoplay()).toBe(true);
});

it.each(["#build", "#partidas"])("bloqueia entrada direta %s antes do primeiro efeito de React", hash => {
  expect(heroSectionFromHash(hash)).toBe(hash.slice(1));
  expect(autoplay(hash, {occluded:false})).toBe(false);
});

it("reavalia a URL quando a aba muda entre agendar e iniciar a mídia", () => {
  expect(autoplay()).toBe(true); // agendamento na Visão Geral
  expect(autoplay("#build", {occluded:false})).toBe(false); // hash mudou, contexto ainda não
  expect(autoplay("#partidas", {occluded:true})).toBe(false);
  expect(autoplay("", {occluded:true})).toBe(false); // voltou, painel ainda visível
  expect(autoplay()).toBe(true); // retorno confirmado
});

it.each(["reducedMotion", "saveData", "manual", "hidden"] as const)("respeita a restrição %s", flag => {
  expect(autoplay("", {[flag]:true})).toBe(false);
});

it("não carrega automaticamente em viewport móvel nem fora da área visível", () => {
  expect(autoplay("", {large:false})).toBe(false);
  expect(autoplay("", {visible:false})).toBe(false);
});
