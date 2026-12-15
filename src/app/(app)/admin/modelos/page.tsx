import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import type { ConteudoModelo } from "@/lib/modelos";
import { Botao, Campo, Cartao, Entrada, Selecao, Tabela, Titulo } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { eliminarModelo, guardarModelo } from "@/app/acoes/avancado";

export default async function Modelos({ searchParams }: PageProps<"/admin/modelos">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal !== "admin" && u.papelGlobal !== "pmo") notFound();
  const [modelos, projetos] = await Promise.all([
    db.select().from(schema.modelosProjeto).orderBy(asc(schema.modelosProjeto.nome)),
    db.select({ id: schema.projetos.id, codigo: schema.projetos.codigo, nome: schema.projetos.nome }).from(schema.projetos).where(eq(schema.projetos.arquivado, false)).orderBy(asc(schema.projetos.numero)),
  ]);
  return (
    <div className="space-y-4">
      <Titulo sub="Um modelo guarda a estrutura de um projeto de referência e pré-preenche projetos novos do mesmo tipo.">Modelos de projeto</Titulo>
      <Mensagens searchParams={searchParams} />
      <Cartao>
        <Tabela cabecalho={["Modelo", "Descrição", "Metodologia", "Conteúdo", ""]} vazio={modelos.length === 0}>
          {modelos.map((m) => {
            const c = m.conteudo as ConteudoModelo;
            return (
              <tr key={m.id}>
                <td className="px-2 py-1.5 font-medium">{m.nome}</td><td className="px-2 py-1.5 text-sm">{m.descricao ?? "—"}</td><td className="px-2 py-1.5">{m.metodologia}</td>
                <td className="px-2 py-1.5 text-xs text-slate-600">{c.tarefas.length} tarefas WBS · {c.requisitos.length} requisitos · {c.riscos.length} riscos · {c.comunicacao.length} comunicações · {c.alocacoes.length} alocações por perfil</td>
                <td className="px-2 py-1.5"><form action={eliminarModelo}><input type="hidden" name="id" value={m.id} /><Botao variante="fantasma">Eliminar</Botao></form></td>
              </tr>
            );
          })}
        </Tabela>
        <form action={guardarModelo} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4 sm:items-end">
          <Campo rotulo="Projeto de referência"><Selecao name="projetoId" required>{projetos.map((p) => <option key={p.id} value={p.id}>{p.codigo} · {p.nome}</option>)}</Selecao></Campo>
          <Campo rotulo="Nome do modelo"><Entrada name="nome" required placeholder="ex.: Implementação ERP" /></Campo>
          <Campo rotulo="Descrição"><Entrada name="descricao" /></Campo>
          <div><Botao>Guardar como modelo</Botao></div>
        </form>
      </Cartao>
    </div>
  );
}
