import { describe, expect, it } from "vitest";
import { calcularSaude, divergeDoDeclarado, lacunasDados, pior, progressoWbs, tarefasAtrasadas, type DadosSaude } from "./saude";

const base: DadosSaude = {
  hoje: "2027-01-15", estado: "ativo", fimPrevisto: "2027-06-30", tarefas: [], fimBaseline: null,
  custoReferencia: null, custoPrevisao: null, riscosSeveridade: [], acoesVencidas: 0, crPendentes: 0, pdsEmAtraso: false,
};
const t = (id: string, inicio: string, fim: string, progresso: number, esforco = 10, paiId: string | null = null) =>
  ({ id, paiId, inicio, fim, progresso, esforcoHoras: esforco });

describe("pior", () => {
  it("escolhe a cor mais grave e ignora nulos", () => {
    expect(pior("verde", null, "ambar")).toBe("ambar");
    expect(pior("ambar", "vermelho")).toBe("vermelho");
    expect(pior(null, null)).toBeNull();
  });
});

describe("progresso da WBS", () => {
  it("pondera pelo esforço e ignora tarefas-mãe", () => {
    const ts = [t("p", "2027-01-01", "2027-01-31", 0), t("a", "2027-01-01", "2027-01-10", 100, 30, "p"), t("b", "2027-01-11", "2027-01-20", 0, 10, "p")];
    const r = progressoWbs(ts, "2027-01-15");
    expect(r.real).toBe(75);
    // a: 100% planeado (30h), b: 4/10 decorridos (10h) → (30 + 4)/40 = 85%
    expect(r.planeado).toBe(85);
  });
  it("sem tarefas devolve nulos", () => {
    expect(progressoWbs([], "2027-01-15")).toEqual({ real: null, planeado: null });
  });
  it("conta tarefas atrasadas", () => {
    expect(tarefasAtrasadas([t("a", "2027-01-01", "2027-01-10", 50), t("b", "2027-01-01", "2027-01-10", 100)], "2027-01-15")).toBe(1);
  });
});

describe("saúde calculada", () => {
  it("sem dados não inventa cor de custo", () => {
    const s = calcularSaude(base);
    expect(s.custo.cor).toBeNull();
    expect(s.prazo.cor).toBeNull();
    expect(s.global.cor).toBeNull();
  });
  it("fim previsto ultrapassado com projeto ativo é vermelho no prazo", () => {
    const s = calcularSaude({ ...base, fimPrevisto: "2027-01-01" });
    expect(s.prazo.cor).toBe("vermelho");
    expect(s.global.cor).toBe("vermelho");
  });
  it("desvio face à baseline: 5 dias âmbar, 15 dias vermelho", () => {
    const ts = [t("a", "2027-01-01", "2027-03-06", 20)];
    expect(calcularSaude({ ...base, tarefas: ts, fimBaseline: "2027-03-01" }).prazo.cor).toBe("ambar");
    expect(calcularSaude({ ...base, tarefas: ts, fimBaseline: "2027-02-19" }).prazo.cor).toBe("vermelho");
  });
  it("SPI abaixo de 0,8 é vermelho", () => {
    const ts = [t("a", "2027-01-01", "2027-01-10", 10)];
    const s = calcularSaude({ ...base, tarefas: ts });
    expect(s.spi).toBe(0.1);
    expect(s.prazo.cor).toBe("vermelho");
  });
  it("custo: 4% verde, 8% âmbar, 12% vermelho", () => {
    expect(calcularSaude({ ...base, custoReferencia: 100, custoPrevisao: 104 }).custo.cor).toBe("verde");
    expect(calcularSaude({ ...base, custoReferencia: 100, custoPrevisao: 108 }).custo.cor).toBe("ambar");
    expect(calcularSaude({ ...base, custoReferencia: 100, custoPrevisao: 112 }).custo.cor).toBe("vermelho");
  });
  it("risco crítico agrava o global para âmbar no mínimo", () => {
    const s = calcularSaude({ ...base, riscosSeveridade: [20] });
    expect(s.global.cor).toBe("ambar");
    expect(s.global.motivos[0]).toContain("crítico");
  });
  it("change requests por decidir afetam o âmbito", () => {
    expect(calcularSaude({ ...base, crPendentes: 1 }).ambito.cor).toBe("ambar");
    expect(calcularSaude({ ...base, crPendentes: 4 }).ambito.cor).toBe("vermelho");
  });
});

describe("melancia e qualidade de dados", () => {
  it("deteta RAG declarado mais otimista do que o calculado", () => {
    expect(divergeDoDeclarado("verde", "vermelho")).toBe(true);
    expect(divergeDoDeclarado("vermelho", "verde")).toBe(false);
    expect(divergeDoDeclarado(null, "vermelho")).toBe(false);
  });
  it("lista lacunas conforme a fase", () => {
    const q = { fase: "START", temGestor: false, temDatas: true, temWbs: false, temBaseline: false, temOrcamento: false, temPds: false };
    expect(lacunasDados(q)).toEqual(["Sem gestor"]);
    expect(lacunasDados({ ...q, fase: "EXECUTE", temGestor: true })).toEqual(["Sem WBS", "Sem baseline", "Sem orçamento", "Sem PDS"]);
  });
});

import { LIMIARES, normalizarLimiares, validarLimiares } from "./saude";
describe("limiares configuráveis", () => {
  it("ignora valores inválidos e mantém os de omissão", () => {
    const l = normalizarLimiares({ prazoAmbarDias: "3", spiAmbar: "abc", custoAmbarPct: -1, outro: 5 });
    expect(l.prazoAmbarDias).toBe(3);
    expect(l.spiAmbar).toBe(LIMIARES.spiAmbar);
    expect(l.custoAmbarPct).toBe(LIMIARES.custoAmbarPct);
  });
  it("valida a coerência entre Âmbar e Vermelho", () => {
    expect(validarLimiares(LIMIARES)).toEqual([]);
    expect(validarLimiares({ ...LIMIARES, prazoVermelhoDias: 0, prazoAmbarDias: 5 })).toHaveLength(1);
  });
  it("calcula com limiares próprios", () => {
    const d = { ...base, custoReferencia: 100, custoPrevisao: 108 };
    expect(calcularSaude(d, { ...LIMIARES, custoVermelhoPct: 0.07 }).custo.cor).toBe("vermelho");
  });
});
