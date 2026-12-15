import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { calcularHeatmap, type Ajustes } from "@/lib/capacidade";
import { dataISO, euros, totaisFinanceiros } from "@/lib/dominio";
import { Botao, Cartao, Entrada, FaseEtiqueta, Selecao, Titulo, cx } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { guardarDecisoesCenario } from "@/app/acoes/avancado";

const n = (v: string | number | null | undefined) => Number(v ?? 0) || 0;
const deslocar = (iso: string, dias: number) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10); };

function Indicador({ titulo, base, cen, fmt, melhorMenor }: { titulo: string; base: number; cen: number; fmt: (v: number) => string; melhorMenor?: boolean }) {
  const d = cen - base;
  const bom = d === 0 ? null : melhorMenor ? d < 0 : d > 0;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className="text-xl font-semibold tabular-nums">{fmt(cen)}</p>
      <p className={cx("text-xs tabular-nums", bom === null ? "text-slate-500" : bom ? "text-emerald-700" : "text-red-700")}>
        atual {fmt(base)} · {d === 0 ? "sem alteração" : `${d > 0 ? "+" : "−"}${fmt(Math.abs(d))}`}
      </p>
    </div>
  );
}

export default async function Cenario({ params, searchParams }: PageProps<"/cenarios/[id]">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal !== "admin" && u.papelGlobal !== "pmo") notFound();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [c] = await db.select().from(schema.cenarios).where(eq(schema.cenarios.id, id)).limit(1);
  if (!c) notFound();
  const projetos = await db.select().from(schema.projetos)
    .where(and(eq(schema.projetos.arquivado, false), inArray(schema.projetos.estado, ["rascunho", "ativo", "suspenso"]))).orderBy(asc(schema.projetos.numero));
  const ids = projetos.map((p) => p.id);
  const [decisoes, custos, bens] = await Promise.all([
    db.select().from(schema.cenarioDecisoes).where(eq(schema.cenarioDecisoes.cenarioId, id)),
    ids.length ? db.select().from(schema.linhasCusto).where(inArray(schema.linhasCusto.projetoId, ids)) : Promise.resolve([]),
    ids.length ? db.select().from(schema.beneficios).where(inArray(schema.beneficios.projetoId, ids)) : Promise.resolve([]),
  ]);
  const dec = (pid: string) => decisoes.find((d) => d.projetoId === pid) ?? { decisao: "manter" as const, dias: 0 };
  const ajustes: Ajustes = new Map(projetos.map((p) => { const d = dec(p.id); return [p.id, { cancelar: d.decisao === "cancelar", dias: d.decisao === "adiar" ? d.dias : 0 }]; }));

  // Orçamento: previsão final; um cancelamento poupa o que ainda não foi gasto.
  const porProj = projetos.map((p) => {
    const t = totaisFinanceiros(custos.filter((l) => l.projetoId === p.id));
    return { p, t, d: dec(p.id) };
  });
  const prevBase = porProj.reduce((s, x) => s + x.t.previsao, 0);
  const prevCen = porProj.reduce((s, x) => s + (x.d.decisao === "cancelar" ? x.t.real : x.t.previsao), 0);
  // Benefícios financeiros quantitativos com data prevista até ao fim do próximo ano.
  const ano = new Date().getFullYear(), limite = `${ano + 1}-12-31`;
  const fin = bens.filter((b) => b.natureza === "quantitativo" && b.tipo === "financeiro");
  const benBase = fin.filter((b) => !b.dataPrevista || b.dataPrevista <= limite).reduce((s, b) => s + n(b.valorPrevisto), 0);
  const benCen = fin.reduce((s, b) => {
    const a = ajustes.get(b.projetoId)!;
    if (a.cancelar) return s;
    const data = b.dataPrevista ? deslocar(b.dataPrevista, a.dias) : null;
    return !data || data <= limite ? s + n(b.valorPrevisto) : s;
  }, 0);
  // Capacidade: 12 meses por perfil.
  const f = { vista: "perfil" as const, gran: "mes" as const, de: dataISO(new Date()), n: 12, equipa: "", competencia: "" };
  const [hb, hc] = await Promise.all([calcularHeatmap(f, u, new Map()), calcularHeatmap(f, u, ajustes)]);
  const sobre = (h: typeof hb) => h.linhas.reduce((s, l) => s + l.celulas.filter((x) => x.nivel === "sobre").length, 0);
  const procura = (h: typeof hb) => h.linhas.reduce((s, l) => s + l.celulas.reduce((t, x) => t + x.procura, 0), 0);
  const COR = { vazio: "bg-slate-50 text-slate-300", sub: "bg-sky-100", ok: "bg-emerald-100", alerta: "bg-amber-200", sobre: "bg-red-500 text-white" } as const;

  return (
    <div className="space-y-4">
      <Titulo sub={<><Link href="/cenarios" className="hover:underline">← Cenários</Link>{c.descricao && ` · ${c.descricao}`}</>}>{c.nome}</Titulo>
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador titulo="Previsão de custo (projetos em curso)" base={prevBase} cen={prevCen} fmt={euros} melhorMenor />
        <Indicador titulo={`Benefícios financeiros até ${ano + 1}`} base={benBase} cen={benCen} fmt={euros} />
        <Indicador titulo="Meses-perfil sobrealocados (12 meses)" base={sobre(hb)} cen={sobre(hc)} fmt={(v) => String(v)} melhorMenor />
        <Indicador titulo="Procura de recursos (12 meses)" base={procura(hb)} cen={procura(hc)} fmt={(v) => `${Math.round(v).toLocaleString("pt-PT")} h`} melhorMenor />
      </div>
      <Cartao titulo="Decisões por projeto">
        <form action={guardarDecisoesCenario}>
          <input type="hidden" name="cenarioId" value={id} />
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500"><tr><th className="px-2 py-1">Projeto</th><th>Fase</th><th>Previsão</th><th>Já gasto</th><th>Decisão</th><th>Adiar (dias)</th></tr></thead>
            <tbody>
              {porProj.map(({ p, t, d }) => (
                <tr key={p.id} className={cx("border-b border-slate-100", d.decisao === "cancelar" && "bg-red-50", d.decisao === "adiar" && "bg-amber-50")}>
                  <td className="px-2 py-1.5"><input type="hidden" name="projetoId" value={p.id} /><span className="font-mono text-xs text-slate-500">{p.codigo}</span> {p.nome}{p.estado !== "ativo" && <span className="text-xs text-slate-500"> · {p.estado}</span>}</td>
                  <td><FaseEtiqueta fase={p.faseAtual} /></td>
                  <td className="tabular-nums">{euros(t.previsao)}</td><td className="tabular-nums">{euros(t.real)}</td>
                  <td><Selecao name={`d_${p.id}`} defaultValue={d.decisao} className="w-32"><option value="manter">Manter</option><option value="adiar">Adiar</option><option value="cancelar">Cancelar</option></Selecao></td>
                  <td><Entrada name={`dias_${p.id}`} type="number" min={1} max={1095} defaultValue={d.dias || 90} className="w-24" /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3"><Botao>Recalcular cenário</Botao></div>
        </form>
      </Cartao>
      <Cartao titulo="Capacidade por perfil no cenário (próximos 12 meses)">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead><tr className="text-slate-500"><th className="px-2 py-1 text-left">Perfil</th>{hc.periodos.map((p) => <th key={p.inicio} className="px-1 py-1">{p.rotulo}</th>)}</tr></thead>
            <tbody>
              {hc.linhas.map((l) => {
                const b = hb.linhas.find((x) => x.chave === l.chave);
                return (
                  <tr key={l.chave}>
                    <td className="px-2 py-1.5 text-sm">{l.nome}</td>
                    {l.celulas.map((x, i) => {
                      const pct = x.capacidade ? Math.round((x.procura / x.capacidade) * 100) : null;
                      const bp = b && b.celulas[i].capacidade ? Math.round((b.celulas[i].procura / b.celulas[i].capacidade) * 100) : null;
                      return <td key={i} className={cx("border border-white px-1 py-1.5 text-center tabular-nums", COR[x.nivel])} title={`Atual ${bp ?? "—"}%`}>{x.nivel === "vazio" ? "·" : pct === null ? `${Math.round(x.procura)}h` : `${pct}%`}</td>;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">Passe o rato sobre uma célula para ver a percentagem atual. Benefícios e custos usam os valores registados nos projetos; projetos sem linhas de custo ou benefícios contam como zero.</p>
      </Cartao>
    </div>
  );
}
