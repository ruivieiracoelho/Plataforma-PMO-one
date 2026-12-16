import { describe, expect, it } from "vitest";
import { gerarAlertas, semanaDe, REGRAS_ALERTA, type ProjetoA } from "./alertas";

const todos = new Set(REGRAS_ALERTA.map((r) => r.tipo));
const p: ProjetoA = { id: "p1", codigo: "PRJ.0001", nome: "X", estado: "ativo", fase: "EXECUTE", fimPrevisto: "2027-06-30", gestores: ["g1"], sponsors: ["s1"], pdsEmAtraso: false };
const base = { hoje: "2027-03-17", ativos: todos, pmo: ["pmo1"], riscoCritico: 20, projetos: [p], gates: [], acoes: [], tarefas: [], riscos: [], sobre: [] };

describe("alertas automáticos", () => {
  it("semana começa à segunda", () => expect(semanaDe("2027-03-17")).toBe("2027-03-15"));

  it("PDS em atraso vai para o gestor com chave semanal", () => {
    const a = gerarAlertas({ ...base, projetos: [{ ...p, pdsEmAtraso: true }] });
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ tipo: "pds_atraso", para: ["g1"], chave: "pds:p1:2027-03-15" });
  });

  it("gate pendente há mais de 5 dias avisa só quem falta decidir", () => {
    const g = { id: "g", projetoId: "p1", ronda: 1, pedidoEm: "2027-03-10", aprovadoresPapeis: ["pmo", "sponsor"], papeisDecididos: ["pmo"], nome: "Gate 3" };
    const a = gerarAlertas({ ...base, gates: [g] });
    expect(a[0].para).toEqual(["s1"]);
    expect(gerarAlertas({ ...base, gates: [{ ...g, pedidoEm: "2027-03-14" }] })).toHaveLength(0);
  });

  it("ação vencida vai para o responsável, uma vez", () => {
    const a = gerarAlertas({ ...base, acoes: [{ id: "a1", projetoId: "p1", descricao: "d", responsavelId: "u1", dataLimite: "2027-03-16", estado: "aberto" }] });
    expect(a[0]).toMatchObject({ para: ["u1"], chave: "acao:a1" });
  });

  it("ignora projetos fechados e regras desligadas", () => {
    expect(gerarAlertas({ ...base, projetos: [{ ...p, estado: "encerrado", pdsEmAtraso: true }] })).toHaveLength(0);
    expect(gerarAlertas({ ...base, ativos: new Set(), projetos: [{ ...p, pdsEmAtraso: true }] })).toHaveLength(0);
  });

  it("fim ultrapassado, tarefa atrasada e risco sem revisão", () => {
    const a = gerarAlertas({
      ...base, projetos: [{ ...p, fimPrevisto: "2027-03-01" }],
      tarefas: [{ id: "t", projetoId: "p1", nome: "T", fim: "2027-03-10", progresso: 50, folha: true }],
      riscos: [{ id: "r", projetoId: "p1", descricao: "R", severidade: 20, estado: "aberto", atualizadoEm: "2027-01-01T10:00:00Z" }],
    });
    expect(a.map((x) => x.tipo).sort()).toEqual(["fim_ultrapassado", "risco_sem_revisao", "tarefa_atrasada"]);
  });

  it("sobrealocação avisa o PMO e a pessoa, sem repetir destinatários", () => {
    const a = gerarAlertas({ ...base, pmo: ["pmo1", "u9"], sobre: [{ recursoId: "r", nome: "Rita", utilizadorId: "u9", semana: "2027-03-22", pct: 150 }] });
    expect(a[0].para).toEqual(["pmo1", "u9"]);
  });
  it("semana sem capacidade diz as horas em vez de uma percentagem", () => {
    const a = gerarAlertas({ ...base, sobre: [{ recursoId: "r", nome: "Rita", utilizadorId: null, semana: "2027-03-22", pct: null, horas: 16 }] });
    expect(a[0].mensagem).toContain("16 h alocadas");
    expect(a[0].mensagem).not.toContain("%");
  });
});
