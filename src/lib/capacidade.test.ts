import { describe, expect, it } from "vitest";
import { capacidadeHoras, diasUteis, inicioSemana, nivelCarga, periodos, procuraHoras } from "./dominio";

const sem = periodos("2027-01-06", 2, "semana");
describe("capacidade", () => {
  it("semanas começam à segunda", () => {
    expect(inicioSemana("2027-01-06")).toBe("2027-01-04");
    expect(sem[0]).toMatchObject({ inicio: "2027-01-04", fim: "2027-01-10" });
    expect(periodos("2027-11-15", 3, "mes").map((p) => p.fim)).toEqual(["2027-11-30", "2027-12-31", "2028-01-31"]);
  });
  it("dias úteis", () => { expect(diasUteis("2027-01-04", "2027-01-10")).toHaveLength(5); });
  it("capacidade desconta férias, feriados, BAU e % para projetos", () => {
    const r = { id: "r1", horasSemana: 40, percentProjetos: 50 };
    expect(capacidadeHoras(r, [], sem[0])).toBe(20);
    const aus = [
      { recursoId: null, inicio: "2027-01-06", fim: "2027-01-06", horasDia: null }, // feriado
      { recursoId: "r1", inicio: "2027-01-07", fim: "2027-01-08", horasDia: "4" }, // BAU 4h
      { recursoId: "r2", inicio: "2027-01-04", fim: "2027-01-08", horasDia: null }, // outro recurso
    ];
    expect(capacidadeHoras(r, aus, sem[0])).toBe(((8 * 2) + 4 + 4) / 2);
  });
  it("procura conta só a sobreposição e ignora feriados", () => {
    const a = { recursoId: "r1", inicio: "2027-01-07", fim: "2027-01-20", percentagem: 50 };
    expect(procuraHoras(a, 40, [], sem[0])).toBe(8);
    expect(procuraHoras(a, 40, [{ recursoId: null, inicio: "2027-01-08", fim: "2027-01-08", horasDia: null }], sem[0])).toBe(4);
    expect(procuraHoras({ ...a, inicio: "2027-02-01", fim: "2027-02-05" }, 40, [], sem[0])).toBe(0);
  });
  it("níveis de carga", () => {
    expect(nivelCarga(0, 0)).toBe("vazio");
    expect(nivelCarga(5, 0)).toBe("sobre");
    expect(nivelCarga(10, 40)).toBe("sub");
    expect(nivelCarga(40, 40)).toBe("ok");
    expect(nivelCarga(42, 40)).toBe("alerta");
    expect(nivelCarga(50, 40)).toBe("sobre");
  });
});

import { avaliarFornecedor } from "./dominio";
describe("procurement", () => {
  it("avalia cobertura, mandatórios e score", () => {
    const reqs = [{ id: "a", mandatorio: true }, { id: "b", mandatorio: true }, { id: "c", mandatorio: false }, { id: "d", mandatorio: false }];
    const r = avaliarFornecedor(reqs, new Map([["a", "ootb"], ["b", "nao_cumpre"], ["c", "configuracao"]]));
    expect(r).toEqual({ pctResposta: 75, pctCobertura: 50, mandFalhados: 1, score: Math.round(((6 + 0 + 2) / 18) * 100) });
    expect(avaliarFornecedor([], new Map()).score).toBe(0);
  });
});
