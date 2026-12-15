import { notFound } from "next/navigation";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { Cartao, Tabela, Titulo, dataHoraPT } from "@/components/ui";

export default async function Auditoria() {
  const u = await exigirUtilizador();
  if (!(u.papelGlobal === "admin" || u.papelGlobal === "pmo")) notFound();
  const lista = await db.select({ a: schema.registoAuditoria, nome: schema.utilizadores.nome, codigo: schema.projetos.codigo }).from(schema.registoAuditoria)
    .leftJoin(schema.utilizadores, eq(schema.registoAuditoria.utilizadorId, schema.utilizadores.id))
    .leftJoin(schema.projetos, eq(schema.registoAuditoria.projetoId, schema.projetos.id))
    .orderBy(desc(schema.registoAuditoria.data)).limit(300);
  return (
    <div className="space-y-4">
      <Titulo sub="Últimos 300 registos. Cada projeto tem também o seu histórico.">Auditoria</Titulo>
      <Cartao>
        <Tabela cabecalho={["Data", "Quem", "Projeto", "Entidade", "Ação"]} vazio={lista.length === 0}>
          {lista.map(({ a, nome, codigo }) => (
            <tr key={a.id}>
              <td className="px-2 py-1.5 text-xs whitespace-nowrap">{dataHoraPT(a.data)}</td>
              <td className="px-2 py-1.5">{nome ?? "Sistema"}</td>
              <td className="px-2 py-1.5 font-mono text-xs">{a.projetoId ? <Link href={`/projetos/${a.projetoId}/historico`} className="hover:underline">{codigo}</Link> : "—"}</td>
              <td className="px-2 py-1.5">{a.entidade}</td>
              <td className="px-2 py-1.5">{a.acao}</td>
            </tr>
          ))}
        </Tabela>
      </Cartao>
    </div>
  );
}
