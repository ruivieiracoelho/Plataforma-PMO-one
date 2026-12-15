"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ABAS = [
  ["", "Visão geral"], ["kickoff", "Kick-off"], ["ciclo", "Ciclo de vida e gates"], ["charter", "Charter"], ["stakeholders", "Stakeholders"],
  ["equipa", "Equipa"], ["raci", "RACI"], ["drn", "DRN e requisitos"], ["beneficios", "Benefícios e alinhamento"],
  ["plano", "WBS e plano"], ["alocacoes", "Recursos"], ["pds", "PDS"], ["riscos", "Riscos"], ["registos", "Issues, decisões e ações"], ["alteracoes", "Change requests"], ["procurement", "Procurement"],
  ["financas", "Finanças"], ["operacao", "Testes, formação e hypercare"], ["fecho", "Entrega e fecho"], ["documentos", "Documentos e dependências"],
] as const;

export default function Separadores({ id, historico, financas }: { id: string; historico: boolean; financas: boolean }) {
  const p = usePathname();
  const base = financas ? ABAS : ABAS.filter(([s]) => s !== "financas");
  const abas = historico ? [...base, ["historico", "Histórico"] as const] : base;
  return (
    <nav className="nao-imprimir flex flex-wrap gap-1 border-b border-slate-200 text-sm">
      {abas.map(([seg, nome]) => {
        const href = `/projetos/${id}${seg ? "/" + seg : ""}`;
        const ativo = seg ? p.startsWith(href) : p === href;
        return (
          <Link key={seg} href={href} aria-current={ativo ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 ${ativo ? "border-slate-900 font-medium text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
            {nome}
          </Link>
        );
      })}
    </nav>
  );
}
