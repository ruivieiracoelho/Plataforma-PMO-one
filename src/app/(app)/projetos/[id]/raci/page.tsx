import { asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { validarAtividadeRaci, type LetraRaci } from "@/lib/dominio";
import { Botao, Cartao, Entrada, Etiqueta } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarAtividadeRaci, guardarRaci, removerAtividadeRaci } from "@/app/acoes/projeto";

export default async function Raci({ params, searchParams }: PageProps<"/projetos/[id]/raci">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const [atividades, sts] = await Promise.all([
    db.select().from(schema.atividadesRaci).where(eq(schema.atividadesRaci.projetoId, id)).orderBy(asc(schema.atividadesRaci.ordem)),
    db.select().from(schema.stakeholders).where(eq(schema.stakeholders.projetoId, id)).orderBy(asc(schema.stakeholders.nome)),
  ]);
  const atrib = atividades.length ? await db.select().from(schema.atribuicoesRaci).where(inArray(schema.atribuicoesRaci.atividadeId, atividades.map((a) => a.id))) : [];
  const letra = (a: string, s: string) => atrib.find((x) => x.atividadeId === a && x.stakeholderId === s)?.letra ?? "";
  const edita = c.pode("editar_projeto");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Matriz RACI">
        <p className="mb-3 text-sm text-slate-600">R: Responsible · A: Accountable (um e um só por atividade) · C: Consulted · I: Informed. As colunas são os stakeholders do projeto.</p>
        {sts.length === 0 ? <p className="text-sm text-amber-700">Registe primeiro os stakeholders.</p> : (
          <form action={guardarRaci}>
            <input type="hidden" name="projetoId" value={id} />
            <div className="overflow-x-auto">
              <table className="text-sm">
                <thead><tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="px-2 py-2 text-left font-medium">Atividade / entregável</th>
                  {sts.map((s) => <th key={s.id} className="px-1 py-2 font-medium" title={s.tipo}>{s.nome}</th>)}
                  <th className="px-2 py-2 text-left font-medium">Validação</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {atividades.map((a) => {
                    const v = validarAtividadeRaci(atrib.filter((x) => x.atividadeId === a.id).map((x) => x.letra as LetraRaci));
                    return (
                      <tr key={a.id} className={v.valida ? "" : "bg-red-50"}>
                        <td className="px-2 py-1.5">{a.descricao}</td>
                        {sts.map((s) => (
                          <td key={s.id} className="px-1 py-1.5 text-center">
                            <select name={`raci:${a.id}:${s.id}`} defaultValue={letra(a.id, s.id)} disabled={!edita} aria-label={`${a.descricao} · ${s.nome}`}
                              className="rounded border border-slate-300 px-1 py-0.5 text-sm">
                              <option value=""></option><option>R</option><option>A</option><option>C</option><option>I</option>
                            </select>
                          </td>
                        ))}
                        <td className="px-2 py-1.5 text-xs">{v.valida ? <Etiqueta cor="verde">Válida</Etiqueta> : <span className="text-red-700">{v.erros.join(" ")}</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {atividades.length === 0 && <p className="py-3 text-sm text-slate-500">Sem atividades.</p>}
            {edita && atividades.length > 0 && <Botao className="mt-3">Guardar matriz</Botao>}
          </form>
        )}
      </Cartao>
      {edita && (
        <div className="grid gap-4 md:grid-cols-2">
          <Cartao titulo="Nova atividade ou entregável">
            <form action={adicionarAtividadeRaci} className="flex gap-2">
              <input type="hidden" name="projetoId" value={id} />
              <Entrada name="descricao" required placeholder="ex.: Aprovar DRN" />
              <Botao>Adicionar</Botao>
            </form>
          </Cartao>
          {atividades.length > 0 && (
            <Cartao titulo="Remover atividade">
              <form action={removerAtividadeRaci} className="flex gap-2">
                <input type="hidden" name="projetoId" value={id} />
                <select name="id" className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm">{atividades.map((a) => <option key={a.id} value={a.id}>{a.descricao}</option>)}</select>
                <Botao variante="secundario">Remover</Botao>
              </form>
            </Cartao>
          )}
        </div>
      )}
    </div>
  );
}
