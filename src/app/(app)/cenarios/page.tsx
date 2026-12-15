import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { Botao, Campo, Cartao, Entrada, Tabela, Titulo, dataHoraPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { criarCenario, eliminarCenario } from "@/app/acoes/avancado";

export default async function Cenarios({ searchParams }: PageProps<"/cenarios">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal !== "admin" && u.papelGlobal !== "pmo") notFound();
  const cs = await db.select({ c: schema.cenarios, autor: schema.utilizadores.nome }).from(schema.cenarios)
    .leftJoin(schema.utilizadores, eq(schema.cenarios.criadoPor, schema.utilizadores.id)).orderBy(desc(schema.cenarios.atualizadoEm));
  return (
    <div className="space-y-4">
      <Titulo sub="Simule incluir, adiar ou cancelar projetos e veja o impacto em orçamento, benefícios e capacidade. Nada é alterado nos projetos.">Cenários what-if</Titulo>
      <Mensagens searchParams={searchParams} />
      <Cartao>
        <Tabela cabecalho={["Cenário", "Descrição", "Autor", "Atualizado", ""]} vazio={cs.length === 0}>
          {cs.map(({ c, autor }) => (
            <tr key={c.id}>
              <td className="px-2 py-1.5"><Link className="font-medium hover:underline" href={`/cenarios/${c.id}`}>{c.nome}</Link></td>
              <td className="px-2 py-1.5 text-sm text-slate-600">{c.descricao ?? "—"}</td>
              <td className="px-2 py-1.5">{autor ?? "—"}</td><td className="px-2 py-1.5">{dataHoraPT(c.atualizadoEm)}</td>
              <td className="px-2 py-1.5"><form action={eliminarCenario}><input type="hidden" name="id" value={c.id} /><Botao variante="fantasma">Eliminar</Botao></form></td>
            </tr>
          ))}
        </Tabela>
        <form action={criarCenario} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3 sm:items-end">
          <Campo rotulo="Nome"><Entrada name="nome" required placeholder="ex.: Orçamento 2027 -15%" /></Campo>
          <Campo rotulo="Descrição"><Entrada name="descricao" /></Campo>
          <div><Botao>Criar cenário</Botao></div>
        </form>
      </Cartao>
    </div>
  );
}
