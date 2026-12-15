import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { FASES, COR_FASE, severidade, totaisFinanceiros, euros, NOMES_GATE } from "@/lib/dominio";
import { Botao, FaseEtiqueta, Rag, Selecao, dataPT } from "@/components/ui";
import BotaoImprimir from "@/components/botao-imprimir";

export default async function Relatorio({ searchParams }: PageProps<"/relatorio">) {
  const u = await exigirUtilizador();
  const sp = await searchParams;
  const pf = typeof sp.portfolio === "string" && sp.portfolio ? sp.portfolio : null;
  const portfolios = await db.select().from(schema.portfolios).orderBy(asc(schema.portfolios.nome));
  const projetos = await db.select().from(schema.projetos)
    .where(and(filtroVisibilidade(u), inArray(schema.projetos.estado, ["ativo", "suspenso", "rascunho"]), pf ? eq(schema.projetos.portfolioId, pf) : undefined))
    .orderBy(asc(schema.projetos.numero));
  const ids = projetos.map((p) => p.id);
  const verFin = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  const [pds, riscos, custos, orcs, gates] = ids.length ? await Promise.all([
    db.select().from(schema.pds).where(and(inArray(schema.pds.projetoId, ids), eq(schema.pds.submetido, true))).orderBy(desc(schema.pds.data)),
    db.select().from(schema.riscos).where(and(inArray(schema.riscos.projetoId, ids), ne(schema.riscos.estado, "fechado"))).orderBy(desc(sql`${schema.riscos.probabilidade} * ${schema.riscos.impacto}`)),
    verFin ? db.select().from(schema.linhasCusto).where(inArray(schema.linhasCusto.projetoId, ids)) : [],
    verFin ? db.select().from(schema.orcamentos).where(inArray(schema.orcamentos.projetoId, ids)) : [],
    db.select({ g: schema.gates, f: schema.fases }).from(schema.gates).innerJoin(schema.fases, eq(schema.gates.faseId, schema.fases.id)).where(and(inArray(schema.fases.projetoId, ids), eq(schema.gates.estado, "pendente"))),
  ]) : [[], [], [], [], []];
  const tot = totaisFinanceiros(custos);
  const aprovado = orcs.reduce((a, o) => a + Number(o.valorAprovado ?? 0), 0);
  const nomePf = portfolios.find((p) => p.id === pf)?.nome ?? "Todos os portfolios";
  return (
    <div className="mx-auto max-w-5xl space-y-6 bg-white p-6 print:p-0">
      <form className="nao-imprimir flex items-end gap-2">
        <Selecao name="portfolio" defaultValue={pf ?? ""} className="w-64" aria-label="Portfolio"><option value="">Todos os portfolios</option>{portfolios.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</Selecao>
        <Botao variante="secundario">Aplicar</Botao>
        <BotaoImprimir />
      </form>
      <header className="border-b-2 border-slate-900 pb-3">
        <p className="text-xs uppercase tracking-wide text-slate-500">Relatório para Steering Committee</p>
        <h1 className="text-2xl font-semibold">{nomePf}</h1>
        <p className="text-sm text-slate-500">Situação a {dataPT(new Date())} · {projetos.length} projeto(s) em curso</p>
      </header>
      <section className="grid grid-cols-5 gap-2 text-center">
        {FASES.map((f) => <div key={f} className="rounded p-2 text-white" style={{ background: COR_FASE[f] }}><p className="text-2xl font-semibold">{projetos.filter((p) => p.faseAtual === f).length}</p><p className="text-xs">{f}</p></div>)}
      </section>
      <section className="grid grid-cols-3 gap-3 text-sm">
        {(["verde", "ambar", "vermelho"] as const).map((r) => <div key={r} className="rounded border border-slate-200 p-2"><Rag valor={r} /> <strong className="ml-2 text-lg">{projetos.filter((p) => p.rag === r).length}</strong></div>)}
      </section>
      {verFin && (
        <section>
          <h2 className="mb-2 font-semibold">Finanças agregadas</h2>
          <table className="w-full text-sm"><tbody className="divide-y divide-slate-100">
            <tr><td className="py-1">Orçamento aprovado</td><td className="py-1 text-right">{euros(aprovado)}</td></tr>
            <tr><td className="py-1">Orçado (CAPEX / OPEX)</td><td className="py-1 text-right">{euros(tot.orcado)} ({euros(tot.capex)} / {euros(tot.opex)})</td></tr>
            <tr><td className="py-1">Real até à data</td><td className="py-1 text-right">{euros(tot.real)}</td></tr>
            <tr><td className="py-1">Previsão final</td><td className="py-1 text-right font-semibold">{euros(tot.previsao)}</td></tr>
          </tbody></table>
        </section>
      )}
      <section>
        <h2 className="mb-2 font-semibold">Projetos</h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-300 text-xs uppercase text-slate-500"><tr><th className="py-1">Projeto</th><th>Fase</th><th>RAG</th><th>Último PDS</th><th>Próximos passos</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {projetos.map((p) => {
              const ultimo = pds.find((x) => x.projetoId === p.id);
              return (
                <tr key={p.id} className="align-top">
                  <td className="py-1.5 pr-2"><span className="font-mono text-xs">{p.codigo}</span><br />{p.nome}</td>
                  <td className="py-1.5"><FaseEtiqueta fase={p.faseAtual} /></td>
                  <td className="py-1.5"><Rag valor={p.rag} /></td>
                  <td className="py-1.5 text-xs">{dataPT(ultimo?.data)}</td>
                  <td className="py-1.5 text-xs whitespace-pre-wrap">{ultimo?.proximosPassos?.slice(0, 280) ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className="grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="mb-2 font-semibold">Top riscos</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm">{riscos.slice(0, 8).map((r) => <li key={r.id}><strong>{severidade(r.probabilidade, r.impacto)}</strong> · {r.descricao} <span className="font-mono text-xs text-slate-500">({projetos.find((p) => p.id === r.projetoId)?.codigo})</span></li>)}</ol>
        </div>
        <div>
          <h2 className="mb-2 font-semibold">Decisões pedidas ao Steering (gates pendentes)</h2>
          <ul className="space-y-1 text-sm">{gates.map(({ g, f }) => <li key={g.id}><span className="font-mono text-xs">{projetos.find((p) => p.id === f.projetoId)?.codigo}</span> · {NOMES_GATE[f.tipo]}</li>)}{gates.length === 0 && <li className="text-slate-500">Nenhuma.</li>}</ul>
        </div>
      </section>
    </div>
  );
}
