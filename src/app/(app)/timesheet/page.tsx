import Link from "next/link";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { dataISO, inicioSemana, periodos, procuraHoras } from "@/lib/dominio";
import { Botao, Cartao, Entrada, Selecao, Titulo, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { guardarHoras } from "@/app/acoes/avancado";

const mudar = (iso: string, d: number) => { const x = new Date(iso + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };

export default async function Timesheet({ searchParams }: PageProps<"/timesheet">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal === "leitor") notFound();
  const sp = await searchParams;
  const gestao = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  const semana = inicioSemana(typeof sp.semana === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.semana) ? sp.semana : dataISO(new Date()));
  const recursos = gestao
    ? await db.select().from(schema.recursos).where(eq(schema.recursos.ativo, true)).orderBy(asc(schema.recursos.nome))
    : await db.select().from(schema.recursos).where(eq(schema.recursos.utilizadorId, u.id));
  const pedido = typeof sp.recurso === "string" ? sp.recurso : "";
  const r = recursos.find((x) => x.id === pedido) ?? recursos.find((x) => x.utilizadorId === u.id) ?? (gestao ? recursos[0] : undefined);
  if (!r) return (
    <div><Titulo>Timesheet</Titulo><Cartao><p className="text-sm text-slate-600">O seu utilizador não está ligado a nenhum recurso. Peça ao PMO para o associar em Capacidade › Recursos.</p></Cartao></div>
  );
  const p = periodos(semana, 1, "semana")[0];
  const [alocs, regs, visiveis, feriados] = await Promise.all([
    db.select().from(schema.alocacoes).where(and(eq(schema.alocacoes.recursoId, r.id), lte(schema.alocacoes.inicio, p.fim), gte(schema.alocacoes.fim, p.inicio))),
    db.select().from(schema.horas).where(and(eq(schema.horas.recursoId, r.id), eq(schema.horas.semana, semana))),
    db.select({ id: schema.projetos.id, codigo: schema.projetos.codigo, nome: schema.projetos.nome, estado: schema.projetos.estado }).from(schema.projetos).where(filtroVisibilidade(u)).orderBy(asc(schema.projetos.numero)),
    db.select().from(schema.ausencias).where(and(lte(schema.ausencias.inicio, p.fim), gte(schema.ausencias.fim, p.inicio))),
  ]);
  const extra = typeof sp.projeto === "string" ? sp.projeto : "";
  const ids = [...new Set([...alocs.map((a) => a.projetoId), ...regs.map((h) => h.projetoId), ...(extra ? [extra] : [])])];
  const linhas = ids.map((pid) => {
    const proj = visiveis.find((v) => v.id === pid);
    const est = alocs.filter((a) => a.projetoId === pid).reduce((t, a) => t + procuraHoras(a, Number(r.horasSemana), feriados, p), 0);
    return { pid, proj, est, real: regs.find((h) => h.projetoId === pid)?.horas ?? "" };
  }).filter((l) => l.proj);
  const totEst = linhas.reduce((t, l) => t + l.est, 0), totReal = linhas.reduce((t, l) => t + Number(l.real || 0), 0);
  const url = (s: string) => `/timesheet?recurso=${r.id}&semana=${s}`;
  return (
    <div className="space-y-4">
      <Titulo sub="Opcional. Registe as horas reais por projeto e semana; a estimativa vem das alocações.">Timesheet</Titulo>
      <Mensagens searchParams={searchParams} />
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <Link className="rounded-md border border-slate-300 bg-white px-3 py-1.5" href={url(mudar(semana, -7))}>← Semana anterior</Link>
        <span className="px-2 font-medium">Semana de {dataPT(p.inicio)} a {dataPT(mudar(p.inicio, 4))}</span>
        <Link className="rounded-md border border-slate-300 bg-white px-3 py-1.5" href={url(mudar(semana, 7))}>Semana seguinte →</Link>
        {gestao && (
          <form className="ml-auto flex gap-2">
            <input type="hidden" name="semana" value={semana} />
            <Selecao name="recurso" defaultValue={r.id} className="w-56">{recursos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecao>
            <Botao variante="secundario">Ver</Botao>
          </form>
        )}
      </div>
      <Cartao titulo={r.nome}>
        <form action={guardarHoras}>
          <input type="hidden" name="recursoId" value={r.id} /><input type="hidden" name="semana" value={semana} />
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500"><tr><th className="px-2 py-1">Projeto</th><th>Estimado (h)</th><th>Real (h)</th><th>Desvio</th></tr></thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.pid} className="border-b border-slate-100">
                  <td className="px-2 py-1.5"><input type="hidden" name="projetoId" value={l.pid} /><span className="font-mono text-xs text-slate-500">{l.proj!.codigo}</span> {l.proj!.nome}</td>
                  <td className="tabular-nums">{l.est.toFixed(1)}</td>
                  <td><Entrada name={`h_${l.pid}`} type="number" step="0.5" min={0} max={80} defaultValue={l.real ? Number(l.real) : ""} className="w-24" /></td>
                  <td className="tabular-nums">{l.real !== "" ? (Number(l.real) - l.est).toFixed(1) : "—"}</td>
                </tr>
              ))}
              <tr className="font-medium"><td className="px-2 py-1.5">Total</td><td className="tabular-nums">{totEst.toFixed(1)}</td><td className="tabular-nums">{totReal.toFixed(1)}</td><td className="tabular-nums">{(totReal - totEst).toFixed(1)}</td></tr>
            </tbody>
          </table>
          {linhas.length > 0 ? <div className="mt-3"><Botao>Guardar horas</Botao></div> : <p className="mt-2 text-sm text-slate-500">Sem alocações nesta semana.</p>}
        </form>
        <form className="mt-3 flex gap-2 border-t border-slate-100 pt-3 text-sm">
          <input type="hidden" name="recurso" value={r.id} /><input type="hidden" name="semana" value={semana} />
          <Selecao name="projeto" className="w-80"><option value="">Acrescentar outro projeto…</option>{visiveis.filter((v) => !ids.includes(v.id) && (v.estado === "ativo" || v.estado === "rascunho")).map((v) => <option key={v.id} value={v.id}>{v.codigo} · {v.nome}</option>)}</Selecao>
          <Botao variante="secundario">Acrescentar</Botao>
        </form>
      </Cartao>
    </div>
  );
}
