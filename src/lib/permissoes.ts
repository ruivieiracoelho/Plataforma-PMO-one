// Matriz de permissões (docs/02-personas-e-perfis.md §4). Função pura, testada.

export type PapelGlobal = "admin" | "pmo" | "utilizador" | "leitor";
export type PapelProjeto = "gestor" | "owner" | "sponsor" | "membro" | "steering";

export type Acao =
  | "gerir_utilizadores"
  | "configurar"
  | "gerir_portfolio"
  | "criar_projeto"
  | "ver_projeto"
  | "editar_projeto"
  | "editar_charter"
  | "pedir_gate"
  | "ver_orcamento"
  | "ver_auditoria";

export interface Contexto {
  papelGlobal: PapelGlobal;
  papeisProjeto?: PapelProjeto[];
  projetoConfidencial?: boolean;
}

export function podeFazer(acao: Acao, c: Contexto): boolean {
  const g = c.papelGlobal;
  const p = c.papeisProjeto ?? [];
  const admin = g === "admin";
  const pmo = g === "pmo";
  if (g === "leitor") {
    return acao === "ver_projeto" && !c.projetoConfidencial;
  }
  switch (acao) {
    case "gerir_utilizadores":
      return admin;
    case "configurar":
    case "gerir_portfolio":
    case "criar_projeto":
      return admin || pmo;
    case "ver_projeto":
      return admin || pmo || !c.projetoConfidencial || p.length > 0;
    case "editar_projeto":
    case "pedir_gate":
      return admin || pmo || p.includes("gestor");
    case "editar_charter":
      return admin || pmo || p.includes("gestor") || p.includes("owner");
    case "ver_orcamento":
      return admin || pmo || p.includes("gestor") || p.includes("sponsor");
    case "ver_auditoria":
      return admin || pmo || p.includes("gestor");
  }
}

/** Papéis de aprovação de gate que o utilizador pode exercer. "pmo" = papel global PMO; "sponsor" = papel no projeto. */
export function papeisAprovacao(c: Contexto): string[] {
  const r: string[] = [];
  if (c.papelGlobal === "pmo") r.push("pmo");
  if (c.papeisProjeto?.includes("sponsor")) r.push("sponsor");
  return r;
}
