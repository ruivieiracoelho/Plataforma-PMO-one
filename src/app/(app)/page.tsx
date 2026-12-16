import Link from "next/link";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { FASES, COR_FASE, severidade, NOMES_GATE, euros, type Fase } from "@/lib/dominio";
import { Etiqueta, FaseEtiqueta, LinkBotao, Rag, Titulo, dataPT } from "@/components/ui";
import { carregarSaude } from "@/lib/saude-dados";
import { divergeDoDeclarado, type Cor } from "@/lib/saude";
import { RagCalculado } from "@/components/saude";
import { BarraCategorias, COR_RAG_HEX, GaugeRag, Kpi, OrcamentoVsReal, Painel, ResumoEstado } from "@/components/graficos";

const PALETA = ["#334155", "#2563eb", "#60a5fa", "#a5b4fc", "#f97316", "#14b8a6", "#e879f9", "#94a3b8"];
type Chave = "verde" | "ambar" | "vermelho" | "sem";
const conta = (cores: (Cor | null)[]) => {
  const c: Record<Chave, number> = { verde: 0, ambar: 0, vermelho: 0, sem: 0 };
  for (const x of cores) c[x ?? "sem"]++;
  return c;
};

export default async function Dashboard() {
  const u = await exigirUtilizador();
  const projetos = await db.select({ p: schema.projetos, pf: schema.portfolios.nome }).from(schema.projetos)
    .innerJoin(schema.portfolios, eq(schema.projetos.portfolioId, schema.portfolios.id))
    .where(and(filtroVisibilidade(u), inArray(schema.projetos.estado, ["rascunho", "ativo", "suspenso"])));
  const ids = projetos.map((x) => x.p.id);
  const vazio = ids.length === 0;
  const [riscos, gatesPend, objetivos] = vazio ? [[], [], []] : await Promise.all([
    db.select().from(schema.riscos).where(and(inArray(schema.riscos.projetoId, ids), ne(schema.riscos.estado, "fechado")))
      .orderBy(desc(sql`${schema.riscos.probabilidade} * ${schema.riscos.impacto}`)).limit(5),
    db.select({ g: schema.gates, f: schema.fases }).from(schema.gates).innerJoin(schema.fases, eq(schema.gates.faseId, schema.fases.id))
      .where(and(inArray(schema.fases.projetoId, ids), eq(schema.gates.estado, "pendente"))),
    db.select({ projetoId: schema.projetoObjetivos.projetoId, nome: schema.objetivosEstrategicos.nome }).from(schema.projetoObjetivos)
      .innerJoin(schema.objetivosEstrategicos, eq(schema.projetoObjetivos.objetivoId, schema.objetivosEstrategicos.id))
      .where(inArray(schema.projetoObjetivos.projetoId, ids)),
  ]);
  const saude = await carregarSaude(projetos.map((x) => x.p));
  const S = (id: string) => saude.get(id)!;
  const proj = (id: string) => projetos.find((x) => x.p.id === id)?.p;

  // Indicadores
  const emRisco = projetos.filter(({ p }) => p.rag === "vermelho" || S(p.id).saude.global.cor === "vermelho");
  const atrasoPds = projetos.filter(({ p }) => S(p.id).saude.global.motivos.includes("PDS em atraso"));
  const divergentes = projetos.filter(({ p }) => divergeDoDeclarado(p.rag, S(p.id).saude.global.cor));
  const comLacunas = projetos.filter(({ p }) => S(p.id).lacunas.length > 0);
  const orc = projetos.reduce((a, { p }) => a + (S(p.id).base.orcamento ?? 0), 0);
  const real = projetos.reduce((a, { p }) => a + S(p.id).base.real, 0);
  const prev = projetos.reduce((a, { p }) => a + (S(p.id).base.previsao ?? 0), 0);

  // Resumo de estado por dimensão
  const cores = (f: (id: string) => Cor | null) => conta(projetos.map(({ p }) => f(p.id)));
  const nivelRisco = (s: number): Cor | null => (s === 0 ? "verde" : s >= 15 ? "vermelho" : s >= 10 ? "ambar" : "verde");
  const nivelAcoes = (n: number): Cor => (n >= 3 ? "vermelho" : n > 0 ? "ambar" : "verde");
  const resumo = [
    { nome: "Global (declarado no PDS)", contagens: conta(projetos.map(({ p }) => p.rag)) },
    { nome: "Global (calculado)", contagens: cores((id) => S(id).saude.global.cor) },
    { nome: "Prazo", contagens: cores((id) => S(id).saude.prazo.cor) },
    { nome: "Custo", contagens: cores((id) => S(id).saude.custo.cor) },
    { nome: "Âmbito", contagens: cores((id) => S(id).saude.ambito.cor) },
    { nome: "Riscos", contagens: cores((id) => nivelRisco(S(id).base.riscoMax)) },
    { nome: "Ações", contagens: cores((id) => nivelAcoes(S(id).base.acoesVencidas)) },
  ];

  // Por objetivo estratégico
  const porObjetivo = new Map<string, number>();
  for (const o of objetivos) porObjetivo.set(o.nome, (porObjetivo.get(o.nome) ?? 0) + 1);
  const semObjetivo = projetos.filter(({ p }) => !objetivos.some((o) => o.projetoId === p.id)).length;
  const itensObjetivo: { nome: string; valor: number; cor: string; claro?: boolean }[] = [...porObjetivo.entries()].sort((a, b) => b[1] - a[1]).map(([nome, valor], i) => ({ nome, valor, cor: PALETA[i % PALETA.length] }));
  if (semObjetivo) itensObjetivo.push({ nome: "Sem objetivo associado", valor: semObjetivo, cor: "#e2e8f0", claro: true });

  // Orçamento vs real por portfolio
  const porPortfolio = new Map<string, { orcamento: number; real: number; previsao: number }>();
  for (const { p, pf } of projetos) {
    const b = S(p.id).base;
    const g = porPortfolio.get(pf) ?? { orcamento: 0, real: 0, previsao: 0 };
    g.orcamento += b.orcamento ?? 0; g.real += b.real; g.previsao += b.previsao ?? 0;
    porPortfolio.set(pf, g);
  }
  const porFase = FASES.map((f) => ({ f, n: projetos.filter((x) => x.p.faseAtual === f).length }));
  const maxFase = Math.max(1, ...porFase.map((x) => x.n));

  return (
    <div className="space-y-4">
      <Titulo sub={`Olá, ${u.nome}. Projetos ativos, em rascunho ou suspensos que pode ver.`}
        acoes={<><LinkBotao href="/trabalho" variante="secundario">O meu trabalho</LinkBotao><LinkBotao href="/roadmap" variante="secundario">Roadmap</LinkBotao><LinkBotao href="/relatorio" variante="secundario">Relatório Steering</LinkBotao></>}>
        Dashboard do portfolio
      </Titulo>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi rotulo="Projetos em curso" valor={projetos.length} tom="azul" sub={`${porFase.find((x) => x.f === "EXECUTE")?.n ?? 0} em execução`} />
        <Kpi rotulo="Em risco" valor={emRisco.length} tom={emRisco.length ? "vermelho" : "verde"} sub="vermelho declarado ou calculado" />
        <Kpi rotulo="Gates pendentes" valor={gatesPend.length} tom={gatesPend.length ? "ambar" : "slate"} sub="à espera de decisão" />
        <Kpi rotulo="PDS em atraso" valor={atrasoPds.length} tom={atrasoPds.length ? "ambar" : "slate"} sub="mais de 14 dias sem PDS" />
        <Kpi rotulo="Previsão vs orçamento" valor={orc ? `${prev > orc ? "+" : ""}${Math.round(((prev - orc) / orc) * 100)}%` : "—"} tom={orc && prev > orc ? "vermelho" : "verde"} sub={orc ? `${euros(prev)} de ${euros(orc)}` : "sem orçamentos"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Painel titulo="Estado global (último PDS)">
          <GaugeRag contagens={conta(projetos.map(({ p }) => p.rag))} />
        </Painel>
        <Painel titulo="Resumo de estado por dimensão" className="lg:col-span-2">
          <ResumoEstado linhas={resumo} />
          <p className="mt-3 text-xs text-slate-500">Verde · Âmbar · Vermelho · sem dados. Prazo, custo e âmbito calculados a partir da WBS, baseline, custos e change requests.</p>
        </Painel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Painel titulo="Projetos por objetivo estratégico" className="lg:col-span-2">
          <BarraCategorias itens={itensObjetivo} />
        </Painel>
        <Painel titulo="Projetos por fase">
          <ul className="space-y-2">
            {porFase.map(({ f, n }) => (
              <li key={f} className="flex items-center gap-2 text-sm">
                <span className="w-16 text-xs font-semibold">{f}</span>
                <div className="h-5 flex-1 rounded bg-slate-100"><div className="h-5 rounded" style={{ width: `${(n / maxFase) * 100}%`, background: COR_FASE[f as Fase] }} /></div>
                <Link href={`/projetos?fase=${f}`} className="w-6 text-right tabular-nums hover:underline">{n}</Link>
              </li>
            ))}
          </ul>
        </Painel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Painel titulo="Orçamento vs real por portfolio">
          <OrcamentoVsReal grupos={[...porPortfolio.entries()].map(([nome, g]) => ({ nome, ...g })).filter((g) => g.orcamento || g.real || g.previsao)} />
          <p className="mt-3 text-xs text-slate-500">Total: orçamento {euros(orc)} · real {euros(real)} · previsão {euros(prev)}.</p>
        </Painel>
        <Painel titulo="Decisões e alertas">
          <ul className="space-y-1.5 text-sm">
            {gatesPend.map(({ g, f }) => {
              const p = proj(f.projetoId)!;
              return <li key={g.id} className="flex items-center gap-2"><FaseEtiqueta fase={f.tipo} /><Link href={`/projetos/${p.id}/ciclo`} className="hover:underline">{p.codigo} · {NOMES_GATE[f.tipo]}</Link></li>;
            })}
            {atrasoPds.map(({ p }) => <li key={p.id} className="flex items-center gap-2"><Etiqueta cor="ambar">PDS</Etiqueta><Link href={`/projetos/${p.id}/pds`} className="hover:underline">{p.codigo} · {p.nome}</Link></li>)}
            {divergentes.map(({ p }) => (
              <li key={`d${p.id}`} className="flex flex-wrap items-center gap-2"><Etiqueta cor="vermelho">Melancia</Etiqueta>
                <Link href={`/projetos/${p.id}`} className="hover:underline">{p.codigo} · {p.nome}</Link>
                <span className="text-xs text-slate-500">{S(p.id).saude.global.motivos[0]}</span></li>
            ))}
            {gatesPend.length + atrasoPds.length + divergentes.length === 0 && <li className="text-slate-500">Nada pendente.</li>}
          </ul>
        </Painel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Painel titulo="Top 5 riscos do portfolio">
          <ul className="space-y-1.5 text-sm">
            {riscos.map((r) => {
              const s = severidade(r.probabilidade, r.impacto);
              return (
                <li key={r.id} className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-8 items-center justify-center rounded text-xs font-bold text-white" style={{ background: s >= 15 ? COR_RAG_HEX.vermelho : COR_RAG_HEX.ambar }}>{s}</span>
                  <span className="flex-1">{r.descricao}</span>
                  <Link href={`/projetos/${r.projetoId}/riscos`} className="font-mono text-xs hover:underline">{proj(r.projetoId)?.codigo}</Link>
                </li>
              );
            })}
            {riscos.length === 0 && <li className="text-slate-500">Sem riscos abertos.</li>}
          </ul>
        </Painel>
        <Painel titulo={`Qualidade dos dados · ${comLacunas.length} projeto(s) incompletos`}>
          <ul className="space-y-1 text-sm">
            {comLacunas.slice(0, 8).map(({ p }) => (
              <li key={p.id}><Link href={`/projetos/${p.id}`} className="hover:underline"><span className="font-mono text-xs">{p.codigo}</span> {p.nome}</Link>
                <span className="text-xs text-slate-500"> · {S(p.id).lacunas.join(", ")}</span></li>
            ))}
            {comLacunas.length > 8 && <li className="text-xs text-slate-500">e mais {comLacunas.length - 8}.</li>}
            {comLacunas.length === 0 && <li className="text-slate-500">Todos os projetos têm os dados mínimos para a fase.</li>}
          </ul>
        </Painel>
      </div>

      <Painel titulo="Projetos">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>{["Projeto", "Portfolio", "Fase", "PDS", "Dados", "Orçamento", "Real", "Previsão", "Desvio", "Fim previsto"].map((h, i) => <th key={h} className={`px-2 py-2 font-medium ${i >= 5 && i <= 8 ? "text-right" : ""}`}>{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projetos.sort((a, b) => a.p.numero - b.p.numero).map(({ p, pf }, i) => {
                const b = S(p.id).base;
                const d = b.orcamento && b.previsao != null ? (b.previsao - b.orcamento) / b.orcamento : null;
                return (
                  <tr key={p.id} className={i % 2 ? "bg-slate-50/60" : ""}>
                    <td className="px-2 py-1.5"><Link href={`/projetos/${p.id}`} className="font-medium hover:underline"><span className="font-mono text-xs text-slate-500">{p.codigo}</span> {p.nome}</Link></td>
                    <td className="px-2 py-1.5 text-slate-600">{pf}</td>
                    <td className="px-2 py-1.5"><FaseEtiqueta fase={p.faseAtual} /></td>
                    <td className="px-2 py-1.5"><Rag valor={p.rag} /></td>
                    <td className="px-2 py-1.5"><RagCalculado valor={S(p.id).saude.global.cor} /></td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{b.orcamento ? euros(b.orcamento) : "—"}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{b.real ? euros(b.real) : "—"}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{b.previsao ? euros(b.previsao) : "—"}</td>
                    <td className={`px-2 py-1.5 text-right tabular-nums ${d != null && d > 0.05 ? "font-semibold text-red-600" : ""}`}>{d == null ? "—" : `${d > 0 ? "+" : ""}${Math.round(d * 100)}%`}</td>
                    <td className="px-2 py-1.5">{dataPT(p.fimPrevisto)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {projetos.length === 0 && <p className="px-2 py-4 text-sm text-slate-500">Sem projetos.</p>}
        </div>
      </Painel>
    </div>
  );
}
