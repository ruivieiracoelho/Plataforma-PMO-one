import { describe, it, expect } from "vitest";
import {
  formatarCodigo, assuntoEmail, nomeDocumento, validarAtividadeRaci, podeAtribuirLetra,
  severidade, nivelSeveridade, quadrantePoderInteresse, resultadoGate, segmentosRoadmap,
  distribuirFases, faseSeguinte, pdsEmAtraso, aprovadoresPorDefeito,
} from "./dominio";

describe("código PRJ", () => {
  it("formata com 4 dígitos", () => {
    expect(formatarCodigo(132)).toBe("PRJ.0132");
    expect(formatarCodigo(1)).toBe("PRJ.0001");
  });
  it("recusa números inválidos", () => {
    expect(() => formatarCodigo(0)).toThrow();
    expect(() => formatarCodigo(10000)).toThrow();
  });
  it("gera assunto de e-mail e nome de documento", () => {
    expect(assuntoEmail("PRJ.0132", "CRM Vendas", "Kick-off")).toBe("[PRJ.0132 - CRM Vendas] Kick-off");
    expect(nomeDocumento("PRJ.0132", "Migração SAP", "drn", "docx")).toBe("PRJ.0132.MigracaoSAP.DRN.docx");
  });
});

describe("RACI", () => {
  it("exige exatamente um A e pelo menos um R", () => {
    expect(validarAtividadeRaci(["R", "A", "C"]).valida).toBe(true);
    expect(validarAtividadeRaci(["R", "C"]).erros).toContain("Falta o Accountable (A).");
    expect(validarAtividadeRaci(["R", "A", "A"]).valida).toBe(false);
    expect(validarAtividadeRaci(["A"]).valida).toBe(false);
  });
  it("impede um segundo A", () => {
    expect(podeAtribuirLetra(["A", "R"], "A")).toBe(false);
    expect(podeAtribuirLetra(["R"], "A")).toBe(true);
    expect(podeAtribuirLetra(["A"], "R")).toBe(true);
  });
});

describe("riscos e stakeholders", () => {
  it("calcula severidade", () => {
    expect(severidade(4, 5)).toBe(20);
    expect(nivelSeveridade(20)).toBe("alta");
    expect(nivelSeveridade(9)).toBe("media");
    expect(nivelSeveridade(4)).toBe("baixa");
  });
  it("classifica quadrante", () => {
    expect(quadrantePoderInteresse(5, 2)).toBe("Manter satisfeito");
    expect(quadrantePoderInteresse(5, 5)).toBe("Gerir de perto");
  });
});

describe("gates", () => {
  it("aprovadores por defeito", () => {
    expect(aprovadoresPorDefeito("START")).toEqual(["pmo", "sponsor"]);
    expect(aprovadoresPorDefeito("EXECUTE")).toEqual(["pmo"]);
  });
  it("fica pendente até todos decidirem", () => {
    expect(resultadoGate(["pmo", "sponsor"], [{ papel: "pmo", decisao: "aprovado" }])).toBe("pendente");
  });
  it("aprova quando todos aprovam, com condições se algum condicionou", () => {
    expect(resultadoGate(["pmo", "sponsor"], [
      { papel: "pmo", decisao: "aprovado" }, { papel: "sponsor", decisao: "aprovado" },
    ])).toBe("aprovado");
    expect(resultadoGate(["pmo"], [{ papel: "pmo", decisao: "aprovado_condicoes" }])).toBe("aprovado_condicoes");
  });
  it("uma rejeição rejeita", () => {
    expect(resultadoGate(["pmo", "sponsor"], [{ papel: "sponsor", decisao: "rejeitado" }])).toBe("rejeitado");
  });
  it("fase seguinte", () => {
    expect(faseSeguinte("START")).toBe("PLAN");
    expect(faseSeguinte("FINISH")).toBeNull();
  });
});

describe("PDS", () => {
  it("atraso após 14 dias", () => {
    const hoje = new Date("2026-12-15");
    expect(pdsEmAtraso(new Date("2026-12-10"), hoje, null)).toBe(false);
    expect(pdsEmAtraso(new Date("2026-11-20"), hoje, null)).toBe(true);
    expect(pdsEmAtraso(null, hoje, null)).toBe(false);
  });
});

describe("roadmap", () => {
  const fases = [
    { tipo: "START" as const, inicioPrevisto: "2026-01-01", fimPrevisto: "2026-01-31", inicioReal: "2026-01-05", fimReal: "2026-02-10" },
    { tipo: "PLAN" as const, inicioPrevisto: "2026-02-01", fimPrevisto: "2026-03-31", inicioReal: "2026-02-11", fimReal: null },
    { tipo: "EXECUTE" as const, inicioPrevisto: "2026-04-01", fimPrevisto: "2026-08-31", inicioReal: null, fimReal: null },
    { tipo: "DELIVER" as const, inicioPrevisto: null, fimPrevisto: null, inicioReal: null, fimReal: null },
  ];
  it("usa reais nas concluídas, real+previsto na atual e previstos nas futuras", () => {
    const s = segmentosRoadmap(fases, "PLAN");
    expect(s).toHaveLength(3);
    expect(s[0]).toMatchObject({ tipo: "START", inicio: "2026-01-05", fim: "2026-02-10", real: true });
    expect(s[1]).toMatchObject({ tipo: "PLAN", inicio: "2026-02-11", fim: "2026-03-31", atual: true, real: false });
    expect(s[2]).toMatchObject({ tipo: "EXECUTE", inicio: "2026-04-01", real: false });
  });
  it("distribui fases entre início e fim", () => {
    const d = distribuirFases("2026-01-01", "2026-12-31");
    expect(d).toHaveLength(5);
    expect(d[0].inicio).toBe("2026-01-01");
    expect(d[4].fim).toBe("2026-12-31");
    for (let i = 1; i < 5; i++) expect(d[i].inicio > d[i - 1].fim).toBe(true);
  });
});

import { roi, totaisFinanceiros, scorePonderado, desvioDias, proximoCodigoWbs, compararWbs } from "./dominio";
describe("finanças e scoring", () => {
  it("ROI", () => {
    expect(roi(100_000, 3, 200_000)).toBeCloseTo(0.5);
    expect(roi(1, 1, 0)).toBeNull();
  });
  it("totais e desvio", () => {
    const t = totaisFinanceiros([
      { natureza: "capex", orcado: "1000", real: "200", previsao: "1100" },
      { natureza: "opex", orcado: 500, real: 0, previsao: 500 },
    ]);
    expect(t).toMatchObject({ orcado: 1500, real: 200, previsao: 1600, capex: 1000, opex: 500, desvio: 100 });
  });
  it("score ponderado", () => {
    const c = [{ id: "a", peso: 60 }, { id: "b", peso: 40 }];
    expect(scorePonderado(c, { a: 5, b: 5 })).toBe(100);
    expect(scorePonderado(c, { a: 5 })).toBe(60);
    expect(scorePonderado([], {})).toBe(0);
  });
  it("desvio de prazo", () => {
    expect(desvioDias("2027-01-11", "2027-01-01")).toBe(10);
    expect(desvioDias(null, "2027-01-01")).toBeNull();
  });
  it("códigos WBS", () => {
    expect(proximoCodigoWbs(null, ["1", "2"])).toBe("3");
    expect(proximoCodigoWbs("1.2", ["1.2.1", "1.2.3"])).toBe("1.2.4");
    expect(["1.10", "1.2", "2", "1"].sort(compararWbs)).toEqual(["1", "1.2", "1.10", "2"]);
  });
});
