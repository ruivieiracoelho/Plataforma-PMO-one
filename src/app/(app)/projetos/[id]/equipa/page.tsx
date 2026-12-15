import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { Botao, Campo, Cartao, Selecao, Tabela } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarMembro, removerMembro } from "@/app/acoes/projeto";

const PAPEIS = { gestor: "Gestor de Projeto", owner: "Owner de negócio", sponsor: "Sponsor", steering: "Steering Committee", membro: "Membro de equipa" } as const;

export default async function Equipa({ params, searchParams }: PageProps<"/projetos/[id]/equipa">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const membros = await db.select({ m: schema.membrosProjeto, nome: schema.utilizadores.nome }).from(schema.membrosProjeto)
    .innerJoin(schema.utilizadores, eq(schema.membrosProjeto.utilizadorId, schema.utilizadores.id))
    .where(eq(schema.membrosProjeto.projetoId, id)).orderBy(asc(schema.membrosProjeto.papel));
  const utilizadores = await db.select({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.utilizadores).where(eq(schema.utilizadores.ativo, true)).orderBy(asc(schema.utilizadores.nome));
  const edita = c.pode("editar_projeto");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Equipa e Steering Committee">
        <p className="mb-3 text-sm text-slate-600">Os papéis no projeto definem as permissões de cada pessoa neste projeto (ver matriz de permissões). Pessoas externas sem conta registam-se como stakeholders.</p>
        <Tabela cabecalho={["Papel", "Pessoa", ""]} vazio={membros.length === 0}>
          {membros.map(({ m, nome }) => (
            <tr key={m.id}>
              <td className="px-2 py-1.5">{PAPEIS[m.papel]}</td>
              <td className="px-2 py-1.5 font-medium">{nome}</td>
              <td className="px-2 py-1.5">{edita && (
                <form action={removerMembro}><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={m.id} /><Botao variante="fantasma" className="text-xs">Remover</Botao></form>
              )}</td>
            </tr>
          ))}
        </Tabela>
      </Cartao>
      {edita && (
        <Cartao titulo="Adicionar à equipa">
          <form action={adicionarMembro} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Pessoa"><Selecao name="utilizadorId" required>{utilizadores.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="Papel"><Selecao name="papel" defaultValue="membro">{Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Selecao></Campo>
            <Botao>Adicionar</Botao>
          </form>
        </Cartao>
      )}
    </div>
  );
}
