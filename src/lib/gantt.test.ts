import { describe, expect, it } from "vitest";
import { escala, estadoTarefa, posicao, posicaoDia } from "./gantt";

describe("estado da tarefa", () => {
  const h = "2027-03-15";
  it("classifica pela data de hoje e pelo progresso", () => {
    expect(estadoTarefa({ inicio: "2027-03-01", fim: "2027-03-10", progresso: 100 }, h)).toBe("concluida");
    expect(estadoTarefa({ inicio: "2027-03-01", fim: "2027-03-10", progresso: 60 }, h)).toBe("atrasada");
    expect(estadoTarefa({ inicio: "2027-03-10", fim: "2027-03-20", progresso: 0 }, h)).toBe("em_curso");
    expect(estadoTarefa({ inicio: "2027-03-20", fim: "2027-03-30", progresso: 0 }, h)).toBe("por_iniciar");
  });
});

describe("escala do gantt", () => {
  it("vai do início do primeiro mês ao fim do último", () => {
    const e = escala(["2027-02-10", null, "2027-01-15", "2027-03-02"])!;
    expect(e.inicio).toBe("2027-01-01");
    expect(e.fim).toBe("2027-03-31");
    expect(e.dias).toBe(90);
    expect(e.meses.map((m) => m.rotulo)).toEqual(["jan 2027", "fev", "mar"]);
    expect(e.meses.reduce((a, m) => a + m.largura, 0)).toBeCloseTo(100);
  });
  it("sem datas devolve null", () => expect(escala([null])).toBeNull());
  it("posiciona barras e o dia de hoje", () => {
    const e = escala(["2027-01-01", "2027-01-10"])!; // 31 dias
    const p = posicao(e, "2027-01-01", "2027-01-31");
    expect(p.esquerda).toBe(0);
    expect(p.largura).toBeCloseTo(100);
    expect(posicaoDia(e, "2027-02-01")).toBeNull();
    expect(posicaoDia(e, "2027-01-01")).toBeCloseTo((0.5 / 31) * 100);
  });
});

import { criaCiclo, violaDependencia } from "./gantt";
describe("dependências entre tarefas", () => {
  const deps = [{ predecessoraId: "a", sucessoraId: "b" }, { predecessoraId: "b", sucessoraId: "c" }];
  it("deteta ciclos e autodependência", () => {
    expect(criaCiclo(deps, "c", "a")).toBe(true);
    expect(criaCiclo(deps, "a", "a")).toBe(true);
    expect(criaCiclo(deps, "a", "c")).toBe(false);
  });
  it("fim-início violado quando a sucessora começa antes do fim", () => {
    expect(violaDependencia("2027-03-10", "2027-03-10")).toBe(true);
    expect(violaDependencia("2027-03-10", "2027-03-11")).toBe(false);
    expect(violaDependencia(null, "2027-03-11")).toBe(false);
  });
});
