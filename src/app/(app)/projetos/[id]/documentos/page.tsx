import { and, asc, desc, eq, ne, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina, filtroVisibilidade } from "@/lib/servico";
import { FASES, NOMES_TIPO_DOC, nomeDocumento } from "@/lib/dominio";
import { Botao, Campo, Cartao, Entrada, Selecao, Tabela, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarDocumento, gerirDependencia } from "@/app/acoes/entrega";
import Link from "next/link";

export default async function Documentos({ params, searchParams }: PageProps<"/projetos/[id]/documentos">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const p = c.projeto;
  const [docs, deps, outros] = await Promise.all([
    db.select().from(schema.documentos).where(eq(schema.documentos.projetoId, id)).orderBy(desc(schema.documentos.criadoEm)),
    db.select().from(schema.dependencias).where(or(eq(schema.dependencias.destinoId, id), eq(schema.dependencias.origemId, id))),
    db.select({ id: schema.projetos.id, codigo: schema.projetos.codigo, nome: schema.projetos.nome }).from(schema.projetos).where(and(filtroVisibilidade(c.u), ne(schema.projetos.id, id))).orderBy(asc(schema.projetos.numero)),
  ]);
  const proj = (pid: string) => outros.find((o) => o.id === pid);
  const edita = c.pode("editar_projeto");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Documentos do projeto">
        <p className="mb-2 text-sm text-slate-600">Os ficheiros ficam no vosso repositório documental (SharePoint, OneDrive…). Aqui regista-se a ligação, com o nome segundo a nomenclatura <span className="font-mono text-xs">{nomeDocumento(p.codigo, p.nome, "TIPO", "ext")}</span>.</p>
        <Tabela cabecalho={["Tipo", "Nome", "Fase", "Versão", "Data", ""]} vazio={docs.length === 0}>
          {docs.map((d) => (
            <tr key={d.id}>
              <td className="px-2 py-1.5 text-xs">{NOMES_TIPO_DOC[d.tipo] ?? d.tipo}</td>
              <td className="px-2 py-1.5 font-mono text-xs">{d.nome}</td>
              <td className="px-2 py-1.5">{d.fase ?? "—"}</td>
              <td className="px-2 py-1.5">{d.versao ?? "—"}</td>
              <td className="px-2 py-1.5">{dataPT(d.criadoEm)}</td>
              <td className="px-2 py-1.5"><a href={d.ligacao} target="_blank" rel="noopener noreferrer" className="text-sm underline">Abrir</a></td>
            </tr>
          ))}
        </Tabela>
        {edita && (
          <form action={adicionarDocumento} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-6 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Tipo"><Selecao name="tipo">{Object.entries(NOMES_TIPO_DOC).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}</Selecao></Campo>
            <div className="sm:col-span-2"><Campo rotulo="Nome" ajuda="Sugestão: código.Nome.TIPO.ext"><Entrada name="nome" required defaultValue={nomeDocumento(p.codigo, p.nome, "DRN", "docx")} /></Campo></div>
            <Campo rotulo="Fase"><Selecao name="fase" defaultValue={p.faseAtual}><option value="">—</option>{FASES.map((f) => <option key={f}>{f}</option>)}</Selecao></Campo>
            <Campo rotulo="Versão"><Entrada name="versao" placeholder="v1.0" /></Campo>
            <div className="sm:col-span-5"><Campo rotulo="Ligação (https://)"><Entrada name="ligacao" type="url" required /></Campo></div>
            <Botao>Registar</Botao>
          </form>
        )}
      </Cartao>
      <Cartao titulo="Dependências entre projetos">
        <ul className="space-y-1 text-sm">
          {deps.map((d) => {
            const entra = d.destinoId === id;
            const outro = proj(entra ? d.origemId : d.destinoId);
            return (
              <li key={d.id} className="flex items-center justify-between gap-2">
                <span>{entra ? "Depende de" : "É pré-requisito de"} {outro ? <Link href={`/projetos/${outro.id}`} className="underline"><span className="font-mono text-xs">{outro.codigo}</span> {outro.nome}</Link> : "(projeto sem acesso)"} {d.descricao && <span className="text-slate-500">· {d.descricao}</span>}</span>
                {edita && entra && <form action={gerirDependencia}><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="eliminar" value={d.id} /><Botao variante="fantasma" className="text-xs">Remover</Botao></form>}
              </li>
            );
          })}
          {deps.length === 0 && <li className="text-slate-500">Sem dependências.</li>}
        </ul>
        {edita && (
          <form action={gerirDependencia} className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Este projeto depende de"><Selecao name="origemId" className="w-72">{outros.map((o) => <option key={o.id} value={o.id}>{o.codigo} {o.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="Descrição"><Entrada name="descricao" className="w-72" /></Campo>
            <Botao>Adicionar</Botao>
          </form>
        )}
      </Cartao>
    </div>
  );
}
