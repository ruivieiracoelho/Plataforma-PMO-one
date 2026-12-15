import Link from "next/link";
import { and, asc, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { Botao, Cartao, Etiqueta, Tabela, Titulo, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { alterarEstadoRegisto } from "@/app/acoes/projeto";

export default async function MinhasAcoes({ searchParams }: PageProps<"/acoes">) {
  const u = await exigirUtilizador();
  const hoje = new Date().toISOString().slice(0, 10);
  const lista = await db.select({ r: schema.registos, codigo: schema.projetos.codigo, nome: schema.projetos.nome }).from(schema.registos)
    .innerJoin(schema.projetos, eq(schema.registos.projetoId, schema.projetos.id))
    .where(and(eq(schema.registos.responsavelId, u.id), eq(schema.registos.tipo, "acao"), ne(schema.registos.estado, "fechado")))
    .orderBy(asc(schema.registos.dataLimite));
  return (
    <div className="space-y-4">
      <Titulo sub="Ações abertas atribuídas a si, em todos os projetos.">As minhas ações</Titulo>
      <Mensagens searchParams={searchParams} />
      <Cartao>
        <Tabela cabecalho={["Projeto", "Ação", "Data limite", "Estado"]} vazio={lista.length === 0}>
          {lista.map(({ r, codigo, nome }) => (
            <tr key={r.id}>
              <td className="px-2 py-1.5"><Link href={`/projetos/${r.projetoId}/registos`} className="hover:underline"><span className="font-mono text-xs">{codigo}</span> {nome}</Link></td>
              <td className="px-2 py-1.5">{r.descricao}</td>
              <td className="px-2 py-1.5">{dataPT(r.dataLimite)} {r.dataLimite && r.dataLimite < hoje && <Etiqueta cor="vermelho">Vencida</Etiqueta>}</td>
              <td className="px-2 py-1.5">
                {u.papelGlobal !== "leitor" && (
                  <form action={alterarEstadoRegisto} className="flex gap-1">
                    <input type="hidden" name="projetoId" value={r.projetoId} /><input type="hidden" name="id" value={r.id} /><input type="hidden" name="voltar" value="acoes" />
                    <select name="estado" defaultValue={r.estado} aria-label="Estado" className="rounded border border-slate-300 text-xs"><option value="aberto">Aberto</option><option value="em_curso">Em curso</option><option value="fechado">Fechado</option></select>
                    <Botao variante="fantasma" className="text-xs">OK</Botao>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </Tabela>
      </Cartao>
    </div>
  );
}
