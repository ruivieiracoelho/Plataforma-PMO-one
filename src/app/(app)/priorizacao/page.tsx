import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { scorePonderado, roi, totaisFinanceiros, euros } from "@/lib/dominio";
import { Botao, Campo, Cartao, Entrada, FaseEtiqueta, Rag, Tabela, Titulo } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { criarObjetivo, guardarCriterios } from "@/app/acoes/planeamento";

export default async function Priorizacao({ searchParams }: PageProps<"/priorizacao">) {
  const u = await exigirUtilizador();
  const gere = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  const projetos = await db.select().from(schema.projetos).where(and(filtroVisibilidade(u), inArray(schema.projetos.estado, ["rascunho", "ativo", "suspenso"])));
  const ids = projetos.map((p) => p.id);
  const [criterios, objetivos, pont, ligacoes, bens, custos, orcs] = await Promise.all([
    db.select().from(schema.criteriosScoring).orderBy(asc(schema.criteriosScoring.ordem)),
    db.select().from(schema.objetivosEstrategicos).orderBy(asc(schema.objetivosEstrategicos.nome)),
    ids.length ? db.select().from(schema.pontuacoes).where(inArray(schema.pontuacoes.projetoId, ids)) : [],
    ids.length ? db.select().from(schema.projetoObjetivos).where(inArray(schema.projetoObjetivos.projetoId, ids)) : [],
    ids.length ? db.select().from(schema.beneficios).where(and(inArray(schema.beneficios.projetoId, ids), eq(schema.beneficios.tipo, "financeiro"), eq(schema.beneficios.natureza, "quantitativo"))) : [],
    ids.length ? db.select().from(schema.linhasCusto).where(inArray(schema.linhasCusto.projetoId, ids)) : [],
    ids.length ? db.select().from(schema.orcamentos).where(inArray(schema.orcamentos.projetoId, ids)) : [],
  ]);
  const ativos = criterios.filter((c) => c.ativo);
  const ranking = projetos.map((p) => {
    const vals = Object.fromEntries(pont.filter((x) => x.projetoId === p.id).map((x) => [x.criterioId, x.valor]));
    const custo = totaisFinanceiros(custos.filter((c) => c.projetoId === p.id)).previsao;
    const benAnual = bens.filter((b) => b.projetoId === p.id).reduce((a, b) => a + Number(b.valorPrevisto ?? 0), 0);
    const hor = orcs.find((o) => o.projetoId === p.id)?.horizonteAnos ?? 3;
    return { p, score: scorePonderado(ativos, vals), pontuado: Object.keys(vals).length, roi: roi(benAnual, hor, custo), custo,
      objetivos: ligacoes.filter((l) => l.projetoId === p.id).map((l) => objetivos.find((o) => o.id === l.objetivoId)?.nome).filter(Boolean) };
  }).sort((a, b) => b.score - a.score);

  return (
    <div className="space-y-4">
      <Titulo sub="Ranking por pontuação ponderada (0–100). A pontuação de cada projeto é feita no separador Benefícios e alinhamento do projeto.">Priorização do portfolio</Titulo>
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Ranking">
        <Tabela cabecalho={["#", "Projeto", "Fase", "RAG", "Score", "ROI previsto", "Custo (previsão)", "Objetivos"]} vazio={ranking.length === 0}>
          {ranking.map((r, i) => (
            <tr key={r.p.id}>
              <td className="px-2 py-1.5 font-semibold">{i + 1}</td>
              <td className="px-2 py-1.5"><Link href={`/projetos/${r.p.id}/beneficios`} className="hover:underline"><span className="font-mono text-xs">{r.p.codigo}</span> {r.p.nome}</Link></td>
              <td className="px-2 py-1.5"><FaseEtiqueta fase={r.p.faseAtual} /></td>
              <td className="px-2 py-1.5"><Rag valor={r.p.rag} /></td>
              <td className="px-2 py-1.5">
                <div className="flex items-center gap-2"><div className="h-2 w-24 rounded bg-slate-100"><div className="h-2 rounded bg-slate-800" style={{ width: `${r.score}%` }} /></div><span className="font-medium">{r.score}</span></div>
                {r.pontuado < ativos.length && <span className="text-xs text-amber-700">{ativos.length - r.pontuado} critério(s) por pontuar</span>}
              </td>
              <td className="px-2 py-1.5">{r.roi == null ? "—" : `${Math.round(r.roi * 100)}%`}</td>
              <td className="px-2 py-1.5">{r.custo ? euros(r.custo) : "—"}</td>
              <td className="px-2 py-1.5 text-xs text-slate-600">{r.objetivos.join(", ") || "—"}</td>
            </tr>
          ))}
        </Tabela>
      </Cartao>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Critérios de scoring">
          <form action={guardarCriterios} className="space-y-2 text-sm">
            {criterios.map((c) => (
              <div key={c.id} className="flex items-center gap-2">
                <label className="flex flex-1 items-center gap-2"><input type="checkbox" name={`ativo:${c.id}`} defaultChecked={c.ativo} disabled={!gere} /> {c.nome}</label>
                <Entrada type="number" name={`peso:${c.id}`} defaultValue={c.peso} min={0} max={100} className="w-20" disabled={!gere} aria-label={`Peso ${c.nome}`} /> %
              </div>
            ))}
            {gere && (<>
              <div className="flex items-center gap-2 border-t border-slate-100 pt-2"><Entrada name="novoNome" placeholder="Novo critério (opcional)" className="flex-1" /><Entrada type="number" name="novoPeso" defaultValue={0} min={0} max={100} className="w-20" aria-label="Peso do novo critério" /> %</div>
              <Botao>Guardar critérios</Botao>
              <p className="text-xs text-slate-500">Os pesos dos critérios ativos têm de somar 100. Cada projeto é pontuado de 0 a 5 por critério.</p>
            </>)}
          </form>
        </Cartao>
        <Cartao titulo="Objetivos estratégicos">
          <ul className="mb-3 space-y-1 text-sm">
            {objetivos.map((o) => <li key={o.id}><strong>{o.nome}</strong>{o.periodo && <span className="text-slate-500"> · {o.periodo}</span>} <span className="text-xs text-slate-500">({ligacoes.filter((l) => l.objetivoId === o.id).length} projeto(s))</span></li>)}
            {objetivos.length === 0 && <li className="text-slate-500">Sem objetivos definidos.</li>}
          </ul>
          {gere && (
            <form action={criarObjetivo} className="grid gap-2 sm:grid-cols-3 sm:items-end">
              <Campo rotulo="Nome"><Entrada name="nome" required /></Campo>
              <Campo rotulo="Período"><Entrada name="periodo" placeholder="ex.: 2027" /></Campo>
              <Botao>Adicionar</Botao>
            </form>
          )}
        </Cartao>
      </div>
    </div>
  );
}
