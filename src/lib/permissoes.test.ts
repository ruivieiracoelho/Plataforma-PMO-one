import { describe, it, expect } from "vitest";
import { podeFazer, papeisAprovacao } from "./permissoes";

describe("permissões", () => {
  it("só admin gere utilizadores", () => {
    expect(podeFazer("gerir_utilizadores", { papelGlobal: "admin" })).toBe(true);
    expect(podeFazer("gerir_utilizadores", { papelGlobal: "pmo" })).toBe(false);
  });
  it("gestor edita o seu projeto, membro não", () => {
    expect(podeFazer("editar_projeto", { papelGlobal: "utilizador", papeisProjeto: ["gestor"] })).toBe(true);
    expect(podeFazer("editar_projeto", { papelGlobal: "utilizador", papeisProjeto: ["membro"] })).toBe(false);
  });
  it("owner edita o charter", () => {
    expect(podeFazer("editar_charter", { papelGlobal: "utilizador", papeisProjeto: ["owner"] })).toBe(true);
  });
  it("confidencial só com papel no projeto, PMO ou admin", () => {
    expect(podeFazer("ver_projeto", { papelGlobal: "utilizador", projetoConfidencial: true })).toBe(false);
    expect(podeFazer("ver_projeto", { papelGlobal: "utilizador", papeisProjeto: ["membro"], projetoConfidencial: true })).toBe(true);
    expect(podeFazer("ver_projeto", { papelGlobal: "pmo", projetoConfidencial: true })).toBe(true);
    expect(podeFazer("ver_projeto", { papelGlobal: "leitor", projetoConfidencial: true })).toBe(false);
  });
  it("leitor nunca edita, mesmo com papel no projeto", () => {
    expect(podeFazer("editar_projeto", { papelGlobal: "leitor", papeisProjeto: ["gestor"] })).toBe(false);
  });
  it("orçamento só admin, pmo, gestor e sponsor", () => {
    expect(podeFazer("ver_orcamento", { papelGlobal: "utilizador", papeisProjeto: ["sponsor"] })).toBe(true);
    expect(podeFazer("ver_orcamento", { papelGlobal: "utilizador", papeisProjeto: ["owner"] })).toBe(false);
  });
  it("papéis de aprovação", () => {
    expect(papeisAprovacao({ papelGlobal: "pmo", papeisProjeto: ["sponsor"] })).toEqual(["pmo", "sponsor"]);
    expect(papeisAprovacao({ papelGlobal: "admin" })).toEqual([]);
  });
});
