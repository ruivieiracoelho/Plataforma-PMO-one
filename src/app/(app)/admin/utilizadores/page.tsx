import { notFound } from "next/navigation";
import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { Botao, Campo, Cartao, Entrada, Selecao, Tabela, Titulo, dataHoraPT, Etiqueta } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import FormAcao from "@/components/form-acao";
import { atualizarUtilizador, criarUtilizador, reporPalavraPasse } from "@/app/acoes/admin";

const PAPEIS = [["admin", "Administrador"], ["pmo", "PMO"], ["utilizador", "Utilizador"], ["leitor", "Leitor"]] as const;

export default async function PaginaUtilizadores({ searchParams }: PageProps<"/admin/utilizadores">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal !== "admin") notFound();
  const lista = await db.select().from(schema.utilizadores).orderBy(asc(schema.utilizadores.nome));
  return (
    <div className="space-y-5">
      <Titulo sub="Só o Administrador gere contas. Não há registo aberto.">Utilizadores</Titulo>
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Novo utilizador">
        <FormAcao acao={criarUtilizador} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <Campo rotulo="Utilizador (login)"><Entrada name="login" required placeholder="ex.: ana.ribeiro" /></Campo>
          <Campo rotulo="Nome"><Entrada name="nome" required /></Campo>
          <Campo rotulo="Papel global">
            <Selecao name="papel" defaultValue="utilizador">{PAPEIS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Selecao>
          </Campo>
          <Botao>Criar</Botao>
        </FormAcao>
      </Cartao>
      <Cartao titulo={`Contas (${lista.length})`}>
        <Tabela cabecalho={["Login", "Nome", "Papel", "Ativo", "Estado", "Criado", ""]}>
          {lista.map((x) => (
            <tr key={x.id}>
              <td className="px-2 py-2 font-mono text-xs">{x.login}</td>
              <td className="px-2 py-2" colSpan={3}>
                <form action={atualizarUtilizador} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={x.id} />
                  <Entrada name="nome" defaultValue={x.nome} className="w-56" aria-label="Nome" />
                  <Selecao name="papel" defaultValue={x.papelGlobal} className="w-36" aria-label="Papel">
                    {PAPEIS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                  </Selecao>
                  <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="ativo" defaultChecked={x.ativo} /> Ativo</label>
                  <Botao variante="secundario">Guardar</Botao>
                </form>
              </td>
              <td className="px-2 py-2">
                {x.deveMudarPalavraPasse && <Etiqueta cor="ambar">Palavra-passe temporária</Etiqueta>}
                {x.bloqueadoAte && x.bloqueadoAte > new Date() && <Etiqueta cor="vermelho">Bloqueado</Etiqueta>}
              </td>
              <td className="px-2 py-2 text-xs text-slate-500">{dataHoraPT(x.criadoEm)}</td>
              <td className="px-2 py-2">
                <FormAcao acao={reporPalavraPasse}><input type="hidden" name="id" value={x.id} /><Botao variante="fantasma">Repor palavra-passe</Botao></FormAcao>
              </td>
            </tr>
          ))}
        </Tabela>
      </Cartao>
    </div>
  );
}
