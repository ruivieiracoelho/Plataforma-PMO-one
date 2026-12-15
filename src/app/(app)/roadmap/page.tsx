import Link from "next/link";
import { and, asc, eq, inArray, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { FASES, COR_FASE, DESCRICAO_FASE, segmentosRoadmap, type Fase } from "@/lib/dominio";
import { Botao, Cartao, Rag, Selecao, Titulo, dataPT, NOME_RAG } from "@/components/ui";

const DIA = 86_400_000;
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const ESTADOS = { rascunho: "Rascunho", ativo: "Ativo", suspenso: "Suspenso", cancelado: "Cancelado", encerrado: "Encerrado" } as const;

export default async function Roadmap({ searchParams }: PageProps<"/roadmap">) {
  const u = await exigirUtilizador();
  const sp = await searchParams;
  const f = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : null);
  const conds: SQL[] = [filtroVisibilidade(u)];
  if (f("portfolio")) conds.push(eq(schema.projetos.portfolioId, f("portfolio")!));
  if (f("programa")) conds.push(eq(schema.projetos.programaId, f("programa")!));
  if (f("gestor")) conds.push(inArray(schema.projetos.id, db.select({ id: schema.membrosProjeto.projetoId }).from(schema.membrosProjeto).where(and(eq(schema.membrosProjeto.papel, "gestor"), eq(schema.membrosProjeto.utilizadorId, f("gestor")!)))));
  const estados = f("estado") ? [f("estado")!] : ["rascunho", "ativo", "suspenso", "encerrado"];
  conds.push(inArray(schema.projetos.estado, estados as (keyof typeof ESTADOS)[]));

  const [projetos, portfolios, programas, gestores] = await Promise.all([
    db.select({ p: schema.projetos, pf: schema.portfolios.nome, pr: schema.programas.nome })
      .from(schema.projetos).innerJoin(schema.portfolios, eq(schema.projetos.portfolioId, schema.portfolios.id))
      .leftJoin(schema.programas, eq(schema.projetos.programaId, schema.programas.id))
      .where(and(...conds)).orderBy(asc(schema.portfolios.nome), asc(schema.programas.nome), asc(schema.projetos.inicioPrevisto)),
    db.select().from(schema.portfolios).orderBy(asc(schema.portfolios.nome)),
    db.select().from(schema.programas).orderBy(asc(schema.programas.nome)),
    db.selectDistinct({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.membrosProjeto)
      .innerJoin(schema.utilizadores, eq(schema.membrosProjeto.utilizadorId, schema.utilizadores.id)).where(eq(schema.membrosProjeto.papel, "gestor")),
  ]);
  const fases = projetos.length ? await db.select().from(schema.fases).where(inArray(schema.fases.projetoId, projetos.map((x) => x.p.id))) : [];

  const linhas = projetos.map(({ p, pf, pr }) => ({
    p, pf, pr,
    segs: segmentosRoadmap(fases.filter((x) => x.projetoId === p.id), p.faseAtual, p.estado === "encerrado"),
  }));

  // Janela temporal: do primeiro ao último segmento visível (arredondado ao mês), ou parâmetros de/ate.
  const todas = linhas.flatMap((l) => l.segs.flatMap((s) => [s.inicio, s.fim]));
  const hojeIso = new Date().toISOString().slice(0, 10);
  const deIso = f("de") ?? (todas.length ? todas.reduce((a, b) => (a < b ? a : b)) : hojeIso);
  const ateIso = f("ate") ?? (todas.length ? todas.reduce((a, b) => (a > b ? a : b)) : hojeIso);
  const d0 = new Date(deIso + "T00:00:00Z"); d0.setUTCDate(1);
  const d1 = new Date(ateIso + "T00:00:00Z"); d1.setUTCMonth(d1.getUTCMonth() + 1, 1);
  const ini = d0.getTime(), fim = Math.max(d1.getTime(), ini + 31 * DIA), total = fim - ini;
  const pct = (iso: string) => ((new Date(iso + "T00:00:00Z").getTime() - ini) / total) * 100;
  const meses: { rot: string; esq: number; larg: number; ano: boolean }[] = [];
  for (const m = new Date(ini); m.getTime() < fim; m.setUTCMonth(m.getUTCMonth() + 1)) {
    const prox = new Date(m); prox.setUTCMonth(prox.getUTCMonth() + 1);
    meses.push({ rot: m.getUTCMonth() === 0 ? `${MESES[0]} ${m.getUTCFullYear()}` : MESES[m.getUTCMonth()], esq: ((m.getTime() - ini) / total) * 100, larg: ((prox.getTime() - m.getTime()) / total) * 100, ano: m.getUTCMonth() === 0 });
  }
  const hojePct = pct(hojeIso);
  const poucos = meses.length > 24;

  // Agrupamento Portfolio > Programa
  const grupos = new Map<string, Map<string, typeof linhas>>();
  for (const l of linhas) {
    const g = grupos.get(l.pf) ?? new Map(); grupos.set(l.pf, g);
    const k = l.pr ?? ""; g.set(k, [...(g.get(k) ?? []), l]);
  }

  return (
    <div className="space-y-4">
      <Titulo sub="Uma barra por projeto, com um segmento por fase. Fases concluídas a cheio, fase atual com contorno, fases futuras a tracejado.">Roadmap do portfolio</Titulo>
      <Cartao className="nao-imprimir">
        <form className="flex flex-wrap items-end gap-2 text-sm">
          <Selecao name="portfolio" defaultValue={f("portfolio") ?? ""} className="w-auto" aria-label="Portfolio"><option value="">Todos os portfolios</option>{portfolios.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</Selecao>
          <Selecao name="programa" defaultValue={f("programa") ?? ""} className="w-auto" aria-label="Programa"><option value="">Todos os programas</option>{programas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</Selecao>
          <Selecao name="gestor" defaultValue={f("gestor") ?? ""} className="w-auto" aria-label="Gestor"><option value="">Todos os gestores</option>{gestores.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}</Selecao>
          <Selecao name="estado" defaultValue={f("estado") ?? ""} className="w-auto" aria-label="Estado"><option value="">Todos exceto cancelados</option>{Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Selecao>
          <label className="text-xs text-slate-600">De <input type="date" name="de" defaultValue={f("de") ?? ""} className="rounded border border-slate-300 px-1 py-1" /></label>
          <label className="text-xs text-slate-600">Até <input type="date" name="ate" defaultValue={f("ate") ?? ""} className="rounded border border-slate-300 px-1 py-1" /></label>
          <Botao variante="secundario">Aplicar</Botao>
          <Link href="/roadmap" className="text-xs text-slate-500 hover:underline">Limpar</Link>
        </form>
      </Cartao>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        {FASES.map((t) => <span key={t} className="inline-flex items-center gap-1"><span className="inline-block h-3 w-5 rounded-sm" style={{ background: COR_FASE[t] }} />{t} · {DESCRICAO_FASE[t]}</span>)}
        <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-0.5 bg-red-600" /> Hoje</span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <div className="min-w-[900px]">
          {/* Cabeçalho de meses */}
          <div className="flex border-b border-slate-200 text-[11px] text-slate-500">
            <div className="w-72 shrink-0 px-3 py-2 font-medium">Projeto</div>
            <div className="relative h-8 flex-1">
              {meses.map((m, i) => (
                <div key={i} className={`absolute top-0 h-full border-l ${m.ano ? "border-slate-400 font-semibold text-slate-700" : "border-slate-100"} px-1 pt-2`} style={{ left: `${m.esq}%`, width: `${m.larg}%` }}>
                  {!poucos || m.ano || i % 3 === 0 ? m.rot : ""}
                </div>
              ))}
            </div>
          </div>
          {linhas.length === 0 && <p className="p-4 text-sm text-slate-500">Sem projetos com datas para mostrar.</p>}
          {[...grupos.entries()].map(([pf, progs]) => (
            <div key={pf}>
              <div className="border-b border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">{pf}</div>
              {[...progs.entries()].map(([pr, ls]) => (
                <div key={pr}>
                  {pr && <div className="border-b border-slate-100 bg-slate-50 px-5 py-1 text-xs font-medium text-slate-600">Programa: {pr}</div>}
                  {ls.map(({ p, segs }) => (
                    <div key={p.id} className="flex border-b border-slate-100 hover:bg-slate-50">
                      <div className={`w-72 shrink-0 px-3 py-2 ${pr ? "pl-7" : ""}`}>
                        <Link href={`/projetos/${p.id}`} className="block truncate text-sm font-medium hover:underline" title={p.nome}>{p.nome}</Link>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500"><span className="font-mono">{p.codigo}</span><Rag valor={p.rag} />{p.estado !== "ativo" && <span>{ESTADOS[p.estado]}</span>}</div>
                      </div>
                      <div className="relative flex-1">
                        {meses.filter((m) => m.ano).map((m, i) => <div key={i} className="absolute top-0 h-full border-l border-slate-200" style={{ left: `${m.esq}%` }} />)}
                        {hojePct >= 0 && hojePct <= 100 && <div className="absolute top-0 z-10 h-full w-0.5 bg-red-600" style={{ left: `${hojePct}%` }} aria-hidden />}
                        {segs.map((s) => {
                          const esq = Math.max(0, pct(s.inicio));
                          const dir = Math.min(100, pct(s.fim) + (DIA / total) * 100);
                          if (dir <= 0 || esq >= 100) return null;
                          const futura = !s.real && !s.atual;
                          return (
                            <Link key={s.tipo} href={`/projetos/${p.id}/ciclo`}
                              title={`${p.codigo} · ${s.tipo} (${DESCRICAO_FASE[s.tipo as Fase]})\n${dataPT(s.inicio)} – ${dataPT(s.fim)}${s.real ? " · concluída" : s.atual ? " · em curso" : " · prevista"}\nRAG: ${p.rag ? NOME_RAG[p.rag] : "sem PDS"}`}
                              className="absolute top-1/2 flex h-6 -translate-y-1/2 items-center justify-center overflow-hidden rounded-sm text-[10px] font-semibold text-white"
                              style={{
                                left: `${esq}%`, width: `${Math.max(0.3, dir - esq)}%`,
                                background: futura ? `repeating-linear-gradient(135deg, ${COR_FASE[s.tipo]}, ${COR_FASE[s.tipo]} 4px, ${COR_FASE[s.tipo]}99 4px, ${COR_FASE[s.tipo]}99 8px)` : COR_FASE[s.tipo],
                                outline: s.atual ? "2px solid #0f172a" : undefined, outlineOffset: s.atual ? "1px" : undefined,
                                borderRight: "1px solid white",
                              }}>
                              <span className="truncate px-1">{s.tipo}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-500">{linhas.length} projeto(s). Passe o rato por um segmento para ver datas e estado; clique para abrir o ciclo de vida do projeto.</p>
    </div>
  );
}
