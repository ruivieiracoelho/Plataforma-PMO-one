import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { dataISO, inicioSemana } from "@/lib/dominio";
import { diasDoPlaneador, linhaPlaneador } from "@/lib/planeador";
import { Botao, Entrada, LinkBotao, Selecao, Titulo } from "@/components/ui";

const PALETA = ["#34d399", "#fb923c", "#a78bfa", "#22d3ee", "#f472b6", "#60a5fa", "#facc15", "#4ade80", "#f87171", "#2dd4bf"];
const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const h = (n: number) => `${Math.round(n * 10) / 10}h`.replace(".", ",");
const corProjeto = (id: string) => PALETA[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % PALETA.length];
const somar = (iso: string, n: number) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Planeador diário: recurso × dia, horas livres por dia (negativo = sobrealocado) e barras das alocações. */
export default async function Planeador({ searchParams }: PageProps<"/capacidade/planeador">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal === "leitor") notFound();
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const hoje = dataISO(new Date());
  const de = inicioSemana(/^\d{4}-\d{2}-\d{2}$/.test(s("de")) ? s("de") : hoje);
  const n = Math.min(42, Math.max(7, Number(s("n")) || 14));
  const equipa = s("equipa");
  const dias = diasDoPlaneador(de, n);
  const fim = dias[dias.length - 1];
  const gestao = u.papelGlobal === "admin" || u.papelGlobal === "pmo";

  const [equipas, recursos, aus, alocs, membro] = await Promise.all([
    db.select().from(schema.equipas).orderBy(asc(schema.equipas.nome)),
    db.select().from(schema.recursos).where(eq(schema.recursos.ativo, true)).orderBy(asc(schema.recursos.nome)),
    db.select().from(schema.ausencias).where(and(lte(schema.ausencias.inicio, fim), gte(schema.ausencias.fim, de))),
    db.select({ a: schema.alocacoes, codigo: schema.projetos.codigo, nome: schema.projetos.nome, confidencial: schema.projetos.confidencial })
      .from(schema.alocacoes).innerJoin(schema.projetos, eq(schema.alocacoes.projetoId, schema.projetos.id))
      .where(and(lte(schema.alocacoes.inicio, fim), gte(schema.alocacoes.fim, de), eq(schema.projetos.arquivado, false), inArray(schema.projetos.estado, ["ativo", "rascunho"]))),
    db.select({ p: schema.membrosProjeto.projetoId }).from(schema.membrosProjeto).where(eq(schema.membrosProjeto.utilizadorId, u.id)),
  ]);
  const meus = new Set(membro.map((m) => m.p));
  const alocacoes = alocs.map(({ a, codigo, nome, confidencial }) => ({
    id: a.id, recursoId: a.recursoId, inicio: a.inicio, fim: a.fim, percentagem: a.percentagem, projetoId: a.projetoId,
    rotulo: confidencial && !gestao && !meus.has(a.projetoId) ? `Projeto confidencial · ${a.percentagem}%` : `${codigo} ${nome} · ${a.perfil} · ${a.percentagem}%`,
  }));
  const linhas = recursos.filter((r) => !equipa || r.equipaId === equipa).map((r) => ({ r, l: linhaPlaneador(r, alocacoes, aus, dias) }));
  const nomeEquipa = (id: string | null) => equipas.find((e) => e.id === id)?.nome;
  const qs = (x: Record<string, string>) => `?${new URLSearchParams({ de, n: String(n), equipa, ...x })}`;
  const larg = `${100 / n}%`;

  return (
    <div>
      <Titulo sub="Horas livres por pessoa e por dia, depois das alocações aos projetos ativos. Valores a vermelho são sobrealocação."
        acoes={<><LinkBotao variante="secundario" href="/capacidade">Heatmap semanal</LinkBotao>{gestao && <LinkBotao variante="secundario" href="/capacidade/recursos">Recursos e equipas</LinkBotao>}</>}>
        Planeador de capacidade
      </Titulo>
      <form className="mb-4 flex flex-wrap items-end gap-2 text-sm">
        <Link href={qs({ de: somar(de, -7) })} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50" aria-label="Semana anterior">←</Link>
        <Link href={qs({ de: inicioSemana(hoje) })} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">Hoje</Link>
        <Link href={qs({ de: somar(de, 7) })} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50" aria-label="Semana seguinte">→</Link>
        <label className="ml-2">A partir de<Entrada type="date" name="de" defaultValue={de} className="w-40" /></label>
        <label>Dias<Selecao name="n" defaultValue={String(n)} className="w-24"><option value="7">7</option><option value="14">14</option><option value="28">28</option><option value="42">42</option></Selecao></label>
        <label>Equipa<Selecao name="equipa" defaultValue={equipa} className="w-44"><option value="">Todas</option>{equipas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Selecao></label>
        <Botao>Aplicar</Botao>
      </form>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <div style={{ minWidth: 260 + n * (n > 14 ? 44 : 64) }}>
          {/* Cabeçalho */}
          <div className="grid grid-cols-[260px_1fr] border-b border-slate-200 bg-slate-50">
            <div className="flex items-end px-4 py-2 text-sm font-semibold text-slate-700">Pessoa · projeto</div>
            <div className="flex">
              {dias.map((d) => {
                const w = new Date(d + "T00:00:00Z").getUTCDay();
                return (
                  <div key={d} style={{ width: larg }} className={`border-l border-slate-200 py-2 text-center text-xs ${d === hoje ? "bg-yellow-100 font-semibold text-slate-900" : w === 0 || w === 6 ? "bg-slate-100 text-slate-400" : "text-slate-600"}`}>
                    <div>{d.slice(8)}</div><div className="text-[10px]">{DIAS_SEMANA[w]}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {linhas.map(({ r, l }) => {
            const pct = l.capTotal ? Math.round((l.alocTotal / l.capTotal) * 100) : null;
            const sobre = l.celulas.some((c) => c.livre < -0.05);
            return (
              <div key={r.id} className="grid grid-cols-[260px_1fr] border-b border-slate-200">
                <div className="px-4 py-2">
                  <Link href={`/capacidade/recursos/${r.id}`} className="font-semibold text-blue-700 hover:underline">{r.nome}</Link>
                  <p className="text-xs text-slate-500">{r.perfil}{nomeEquipa(r.equipaId) ? ` · ${nomeEquipa(r.equipaId)}` : ""}{r.externo ? " · externo" : ""}</p>
                  <p className={`text-xs font-medium ${l.livreTotal < 0 ? "text-red-600" : "text-emerald-700"}`}>
                    {h(l.livreTotal)} livres{pct != null && ` (${pct}% alocado)`}
                  </p>
                </div>
                <div className="relative">
                  {/* Fundo: colunas */}
                  <div className="absolute inset-0 flex">
                    {l.celulas.map((c) => (
                      <div key={c.dia} style={{ width: larg }} className={`border-l border-slate-100 ${c.dia === hoje ? "bg-yellow-50" : !c.util ? "bg-slate-50" : ""}`} />
                    ))}
                  </div>
                  {/* Horas livres por dia */}
                  <div className={`relative flex ${sobre ? "border-b border-red-300" : ""}`}>
                    {l.celulas.map((c) => (
                      <div key={c.dia} style={{ width: larg }} className={`py-1.5 pl-1.5 text-xs tabular-nums ${!c.util ? "" : c.livre < -0.05 ? "font-semibold text-red-600" : c.livre > 0.05 ? "text-emerald-700" : "text-slate-400"}`}
                        title={c.util ? `Capacidade ${h(c.capacidade)} · alocado ${h(c.alocado)}` : "Fim de semana"}>
                        {c.util ? h(c.livre) : ""}
                      </div>
                    ))}
                  </div>
                  {/* Barras das alocações */}
                  <div className="relative mb-2" style={{ height: l.barras.length ? l.faixas * 30 : 8 }}>
                    {l.barras.map((b) => (
                      <Link key={b.aloc.id} href={`/projetos/${b.aloc.projetoId}/alocacoes`} title={b.aloc.rotulo}
                        className="absolute flex h-6 items-center overflow-hidden whitespace-nowrap rounded-md px-2 text-xs font-medium text-white shadow-sm hover:brightness-95"
                        style={{ left: `calc(${(b.de / n) * 100}% + 2px)`, width: `calc(${((b.ate - b.de + 1) / n) * 100}% - 4px)`, top: b.faixa * 30, background: corProjeto(b.aloc.projetoId) }}>
                        {b.aloc.rotulo}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
          {linhas.length === 0 && <p className="p-4 text-sm text-slate-500">Sem recursos para estes filtros.</p>}
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">Capacidade = horas/semana ÷ 5 × % para projetos, menos ausências e feriados. Alocações por perfil sem pessoa não aparecem aqui (ver heatmap).</p>
    </div>
  );
}
