import { describe, expect, it } from "vitest";
import { diasDoPlaneador, linhaPlaneador } from "./planeador";

const r = { id: "r1", horasSemana: 40, percentProjetos: 100 };
const a = (id: string, inicio: string, fim: string, percentagem: number) => ({ id, recursoId: "r1", inicio, fim, percentagem, rotulo: id, projetoId: "p" });

describe("planeador diário", () => {
  const dias = diasDoPlaneador("2027-03-01", 7); // segunda a domingo
  it("fim de semana sem capacidade", () => {
    const l = linhaPlaneador(r, [], [], dias);
    expect(l.celulas.map((c) => c.capacidade)).toEqual([8, 8, 8, 8, 8, 0, 0]);
  });
  it("horas livres e sobrealocação", () => {
    const l = linhaPlaneador(r, [a("x", "2027-03-01", "2027-03-03", 50), a("y", "2027-03-02", "2027-03-05", 100)], [], dias);
    expect(l.celulas.slice(0, 5).map((c) => c.livre)).toEqual([4, -4, -4, 0, 0]);
    expect(l.faixas).toBe(2);
    expect(l.livreTotal).toBe(40 - 12 - 32);
  });
  it("ausência de dia inteiro retira a capacidade", () => {
    const l = linhaPlaneador(r, [], [{ recursoId: "r1", inicio: "2027-03-01", fim: "2027-03-01", horasDia: null }], dias);
    expect(l.celulas[0].capacidade).toBe(0);
  });
});
