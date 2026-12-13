import { expect,it } from "vitest";
import { showTinkerClient } from "./hero-stage-policy";
it("só habilita a cena na ficha-piloto com arte habilitada",()=>{
  expect(showTinkerClient(34,true)).toBe(true);
  expect(showTinkerClient(34,false)).toBe(false);
  expect(showTinkerClient(57,true)).toBe(false);
});
