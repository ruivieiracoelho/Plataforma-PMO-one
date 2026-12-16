import { asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { validarAtividadeRaci, type LetraRaci } from "@/lib/dominio";
import { Botao, Cartao, Entrada, Etiqueta } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import CelulaRaci from "@/components/celula-raci";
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
        <div className="mb-4 grid gap-2 text-xs sm:grid-cols-4">
          {([["R", "Responsible", "Faz o trabalho", "bg-blue-600 text-white"], ["A", "Accountable", "Responde pelo resultado (um e só um)", "bg-slate-900 text-white"], ["C", "Consulted", "Dá contributo antes", "bg-blue-100 text-blue-900"], ["I", "Informed", "É mantido informado", "bg-slate-100 text-slate-500"]] as const).map(([l, n, d, c]) => (
            <div key={l} className="flex items-center gap-2">
              <span className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-sm font-semibold ${c}`}>{l}</span>
              <span><span className="font-semibold text-slate-800">{n}</span><span className="block text-slate-500">{d}</span></span>
            </div>
          ))}
        </div>
        {sts.length === 0 ? <p className="text-sm text-amber-700">Registe primeiro os stakeholders.</p> : (
          <form action={guardarRaci}>
            <input type="hidden" name="projetoId" value={id} />
            <div className="overflow-x-auto">
              <table className="text-sm">
                <thead><tr className="border-b-2 border-slate-800 text-xs text-slate-600">
                  <th className="w-8 px-2 py-2 text-left font-semibold">#</th>
                  <th className="px-2 py-2 text-left font-semibold uppercase tracking-wide">Atividade / entregável</th>
                  {sts.map((s) => <th key={s.id} className="max-w-24 px-1 py-2 text-center font-semibold leading-tight" title={s.tipo}>{s.nome}</th>)}
                  <th className="px-2 py-2 text-left font-medium">Validação</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {atividades.map((a, n) => {
                    const v = validarAtividadeRaci(atrib.filter((x) => x.atividadeId === a.id).map((x) => x.letra as LetraRaci));
                    return (
                      <tr key={a.id} className={v.valida ? "" : "bg-red-50"}>
                        <td className="px-2 py-1.5 font-mono text-xs text-slate-400">{String(n + 1).padStart(2, "0")}</td>
                        <td className="px-2 py-1.5">{a.descricao}</td>
                        {sts.map((s) => (
                          <td key={s.id} className="px-1 py-1.5 text-center">
                            <CelulaRaci nome={`raci:${a.id}:${s.id}`} valor={letra(a.id, s.id)} desativado={!edita} rotulo={`${a.descricao} · ${s.nome}`} />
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
            <p className="mt-4 border-t border-slate-200 pt-2 text-xs text-slate-500"><span className="font-semibold uppercase tracking-wide text-slate-700">Regras</span> · Exatamente um A por atividade · Pelo menos um R · Poucos C</p>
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
