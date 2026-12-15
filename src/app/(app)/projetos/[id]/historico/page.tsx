import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { Cartao, Tabela, dataHoraPT } from "@/components/ui";

export default async function Historico({ params }: PageProps<"/projetos/[id]/historico">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  if (!c.pode("ver_auditoria")) notFound();
  const lista = await db.select({ a: schema.registoAuditoria, nome: schema.utilizadores.nome }).from(schema.registoAuditoria)
    .leftJoin(schema.utilizadores, eq(schema.registoAuditoria.utilizadorId, schema.utilizadores.id))
    .where(eq(schema.registoAuditoria.projetoId, id)).orderBy(desc(schema.registoAuditoria.data)).limit(300);
  return (
    <Cartao titulo="Histórico de alterações">
      <Tabela cabecalho={["Data", "Quem", "Entidade", "Ação", "Detalhe"]} vazio={lista.length === 0}>
        {lista.map(({ a, nome }) => (
          <tr key={a.id} className="align-top">
            <td className="px-2 py-1.5 text-xs whitespace-nowrap">{dataHoraPT(a.data)}</td>
            <td className="px-2 py-1.5">{nome ?? "Sistema"}</td>
            <td className="px-2 py-1.5">{a.entidade}</td>
            <td className="px-2 py-1.5">{a.acao}</td>
            <td className="px-2 py-1.5"><details><summary className="cursor-pointer text-xs text-slate-500">ver</summary>
              <pre className="mt-1 max-w-xl overflow-x-auto whitespace-pre-wrap text-[11px]">{JSON.stringify({ antes: a.antes, depois: a.depois }, null, 1)}</pre></details></td>
          </tr>
        ))}
      </Tabela>
    </Cartao>
  );
}
