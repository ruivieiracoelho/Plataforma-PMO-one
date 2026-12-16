"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GRUPOS_PROJETO, grupoDoSegmento, type Aba } from "@/lib/navegacao-projeto";
import type { Fase } from "@/lib/dominio";

export default function Separadores({ id, historico, financas, fase }: { id: string; historico: boolean; financas: boolean; fase: Fase }) {
  const p = usePathname();
  const base = `/projetos/${id}`;
  const seg = p.startsWith(base + "/") ? p.slice(base.length + 1).split("/")[0] : "";
  const visivel = (a: Aba) => (a.restrito === "financas" ? financas : a.restrito === "historico" ? historico : true);
  const grupos = GRUPOS_PROJETO.map((g) => ({ ...g, abas: g.abas.filter(visivel) })).filter((g) => g.abas.length);
  const atual = grupoDoSegmento(seg);
  const href = (s: string) => `${base}${s ? "/" + s : ""}`;
  return (
    <nav className="nao-imprimir space-y-1" aria-label="Secções do projeto">
      <div className="flex flex-wrap gap-1 border-b border-slate-200 text-sm">
        {grupos.map((g) => {
          const ativo = g.id === atual.id;
          const daFase = g.fases.includes(fase);
          return (
            <Link key={g.id} href={href(g.abas[0].seg)} aria-current={ativo ? "true" : undefined}
              title={daFase ? "Secção da fase atual" : undefined}
              className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 ${ativo ? "border-slate-900 font-semibold text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
              {g.nome}
              {daFase && <span className="inline-block h-1.5 w-1.5 rounded-full bg-blue-600" aria-label="fase atual" />}
            </Link>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-1 text-sm">
        {grupos.find((g) => g.id === atual.id)?.abas.map((a) => {
          const ativo = a.seg === seg;
          return (
            <Link key={a.seg} href={href(a.seg)} aria-current={ativo ? "page" : undefined}
              className={`rounded-md px-2.5 py-1 ${ativo ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
              {a.nome}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
