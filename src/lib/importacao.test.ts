import { describe, it, expect } from "vitest";
import { dividirLinhaCsv, lerCsvProjetos } from "./importacao";

describe("importação de projetos por CSV", () => {
  it("respeita aspas e vírgulas dentro de campos", () => {
    expect(dividirLinhaCsv('a,"b, c",d', ",")).toEqual(["a", "b, c", "d"]);
    expect(dividirLinhaCsv('"diz ""olá""";x', ";")).toEqual(['diz "olá"', "x"]);
  });
  it("lê linhas válidas e assinala erros", () => {
    const csv = [
      "codigo_origem,nome,estado,fase_plataforma,pasta",
      "X.1,Projeto A,ativo,PLAN,pasta/a",
      "X.2,Projeto B,encerrado,FINISH,pasta/b",
      "X.3,,ativo,START,pasta/c",
      "X.4,Projeto D,parado,START,pasta/d",
      "X.5,Projeto E,ativo,FIM,pasta/e",
      "X.1,Projeto A,ativo,PLAN,pasta/a",
      "X.6,Projeto F,suspenso,,pasta/f",
    ].join("\n");
    const r = lerCsvProjetos(csv);
    expect(r.linhas.map((l) => l.nome)).toEqual(["Projeto A", "Projeto B", "Projeto F"]);
    expect(r.linhas[2].fase).toBe("START");
    expect(r.erros).toHaveLength(4);
  });
  it("exige as colunas nome e estado", () => {
    expect(lerCsvProjetos("a,b\n1,2").erros[0]).toMatch(/obrigatórias/);
  });
});
