// V3 · Estrutura de navegação do projeto: 6 grupos alinhados com o ciclo de vida, em vez de 20 separadores lado a lado.
import type { Fase } from "./dominio";

export interface Aba { seg: string; nome: string; restrito?: "financas" | "historico" }
export interface Grupo { id: string; nome: string; fases: Fase[]; abas: Aba[] }

export const GRUPOS_PROJETO: Grupo[] = [
  { id: "resumo", nome: "Resumo", fases: [], abas: [{ seg: "", nome: "Visão geral" }, { seg: "ciclo", nome: "Ciclo de vida e gates" }, { seg: "kickoff", nome: "Kick-off" }] },
  { id: "definir", nome: "Definir", fases: ["START"], abas: [
    { seg: "charter", nome: "Charter" }, { seg: "stakeholders", nome: "Stakeholders" }, { seg: "equipa", nome: "Equipa" },
    { seg: "raci", nome: "RACI" }, { seg: "drn", nome: "DRN e requisitos" }, { seg: "beneficios", nome: "Benefícios e alinhamento" },
  ] },
  { id: "planear", nome: "Planear", fases: ["PLAN"], abas: [
    { seg: "plano", nome: "WBS e plano" }, { seg: "alocacoes", nome: "Recursos" }, { seg: "financas", nome: "Finanças", restrito: "financas" }, { seg: "procurement", nome: "Procurement" },
  ] },
  { id: "controlar", nome: "Controlar", fases: ["EXECUTE"], abas: [
    { seg: "pds", nome: "PDS" }, { seg: "riscos", nome: "Riscos" }, { seg: "registos", nome: "Issues, decisões e ações" }, { seg: "alteracoes", nome: "Change requests" },
  ] },
  { id: "entregar", nome: "Entregar e fechar", fases: ["DELIVER", "FINISH"], abas: [
    { seg: "operacao", nome: "Testes, formação e hypercare" }, { seg: "fecho", nome: "Entrega e fecho" },
  ] },
  { id: "arquivo", nome: "Documentos e histórico", fases: [], abas: [
    { seg: "documentos", nome: "Documentos e dependências" }, { seg: "historico", nome: "Histórico", restrito: "historico" },
  ] },
];

/** Separador onde se resolve cada item automático da checklist de fase. */
export const ABA_DA_CHAVE: Record<string, string> = {
  charter: "charter", stakeholders: "stakeholders", equipa: "equipa", raci: "raci", pds: "pds", drn: "drn",
  beneficios: "beneficios", wbs: "plano", baseline: "plano", comunicacao: "plano", cr: "alteracoes",
  orcamento: "financas", deliverables: "fecho", signoff: "fecho", retro: "fecho", handover: "fecho", licoes: "fecho",
};

export function grupoDoSegmento(seg: string): Grupo {
  return GRUPOS_PROJETO.find((g) => g.abas.some((a) => a.seg === seg)) ?? GRUPOS_PROJETO[0];
}
