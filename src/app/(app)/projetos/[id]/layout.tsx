import Link from "next/link";
import { contextoProjetoPagina } from "@/lib/servico";
import { DESCRICAO_FASE, assuntoEmail } from "@/lib/dominio";
import { Etiqueta, FaseEtiqueta, Rag } from "@/components/ui";
import Separadores from "./separadores";

const ESTADOS = { rascunho: "Rascunho", ativo: "Ativo", suspenso: "Suspenso", cancelado: "Cancelado", encerrado: "Encerrado" } as const;

export default async function LayoutProjeto({ children, params }: LayoutProps<"/projetos/[id]">) {
  const { id } = await params;
  const { projeto: p, pode } = await contextoProjetoPagina(id);
  return (
    <div>
      <Link href="/projetos" className="nao-imprimir text-sm text-slate-500 hover:underline">← Projetos</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-slate-500">{p.codigo}</p>
          <h1 className="text-xl font-semibold">{p.nome}</h1>
          <p className="mt-1 text-xs text-slate-500" title="Assunto de e-mail segundo a nomenclatura">{assuntoEmail(p.codigo, p.nome)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FaseEtiqueta fase={p.faseAtual} />
          <span className="text-xs text-slate-500">{DESCRICAO_FASE[p.faseAtual]}</span>
          <Etiqueta cor={p.estado === "ativo" ? "azul" : p.estado === "cancelado" ? "vermelho" : "slate"}>{ESTADOS[p.estado]}</Etiqueta>
          {p.confidencial && <Etiqueta cor="vermelho">Confidencial</Etiqueta>}
          <Rag valor={p.rag} />
        </div>
      </div>
      <Separadores id={id} historico={pode("ver_auditoria")} financas={pode("ver_orcamento")} fase={p.faseAtual} />
      <div className="mt-4">{children}</div>
    </div>
  );
}
