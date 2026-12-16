import Link from "next/link";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { FASES, COR_FASE, severidade, pdsEmAtraso, NOMES_GATE, type Fase } from "@/lib/dominio";
import { Cartao, Etiqueta, FaseEtiqueta, LinkBotao, Rag, Tabela, Titulo, dataPT } from "@/components/ui";
import { carregarSaude } from "@/lib/saude-dados";
import { divergeDoDeclarado } from "@/lib/saude";
import { RagCalculado } from "@/components/saude";

export default async function Dashboard() {
  const u = await exigirUtilizador();
  const projetos = await db.select({ p: schema.projetos, pf: schema.portfolios.nome }).from(schema.projetos)
    .innerJoin(schema.portfolios, eq(schema.projetos.portfolioId, schema.portfolios.id))
    .where(and(filtroVisibilidade(u), inArray(schema.projetos.estado, ["rascunho", "ativo", "suspenso"])));
  const ids = projetos.map((x) => x.p.id);
  const vazio = ids.length === 0;
  const [riscos, gatesPend, ultimosPds, fasesExec, acoesVencidas] = vazio ? [[], [], [], [], []] : await Promise.all([
    db.select().from(schema.riscos).where(and(inArray(schema.riscos.projetoId, ids), ne(schema.riscos.estado, "fechado")))
      .orderBy(desc(sql`${schema.riscos.probabilidade} * ${schema.riscos.impacto}`)).limit(5),
    db.select({ g: schema.gates, f: schema.fases }).from(schema.gates).innerJoin(schema.fases, eq(schema.gates.faseId, schema.fases.id))
      .where(and(inArray(schema.fases.projetoId, ids), eq(schema.gates.estado, "pendente"))),
    db.select({ projetoId: schema.pds.projetoId, ultimo: sql<string>`max(${schema.pds.data})` }).from(schema.pds)
      .where(and(inArray(schema.pds.projetoId, ids), eq(schema.pds.submetido, true))).groupBy(schema.pds.projetoId),
    db.select().from(schema.fases).where(and(inArray(schema.fases.projetoId, ids), eq(schema.fases.tipo, "EXECUTE"))),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.registos)
      .where(and(inArray(schema.registos.projetoId, ids), eq(schema.registos.tipo, "acao"), ne(schema.registos.estado, "fechado"), sql`${schema.registos.dataLimite} < current_date`)),
  ]);
  const nome = (id: string) => projetos.find((x) => x.p.id === id)?.p;
  const porFase = FASES.map((f) => ({ f, n: projetos.filter((x) => x.p.faseAtual === f).length }));
  const porRag = (["verde", "ambar", "vermelho"] as const).map((r) => ({ r, n: projetos.filter((x) => x.p.rag === r).length }));
  const semRag = projetos.filter((x) => !x.p.rag).length;
  const hoje = new Date();
  const atrasoPds = projetos.filter(({ p }) => {
    if (!["EXECUTE", "DELIVER"].includes(p.faseAtual) || p.estado !== "ativo") return false;
    const u = ultimosPds.find((x) => x.projetoId === p.id)?.ultimo;
    const ex = fasesExec.find((x) => x.projetoId === p.id)?.inicioReal;
    return pdsEmAtraso(u ? new Date(u) : null, hoje, ex ? new Date(ex) : null);
  });
  const max = Math.max(1, ...porFase.map((x) => x.n));
  const saude = await carregarSaude(projetos.map((x) => x.p));
  const divergentes = projetos.filter(({ p }) => divergeDoDeclarado(p.rag, saude.get(p.id)?.saude.global.cor ?? null));
  const comLacunas = projetos.filter(({ p }) => (saude.get(p.id)?.lacunas.length ?? 0) > 0);

  return (
    <div className="space-y-4">
      <Titulo sub={`Olá, ${u.nome}. Projetos ativos, em rascunho ou suspensos que pode ver.`} acoes={<LinkBotao href="/roadmap" variante="secundario">Ver roadmap</LinkBotao>}>Dashboard do portfolio</Titulo>
      <div className="grid gap-4 md:grid-cols-4">
        <Cartao><p className="text-xs uppercase text-slate-500">Projetos em curso</p><p className="text-3xl font-semibold">{projetos.length}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Gates pendentes</p><p className="text-3xl font-semibold">{gatesPend.length}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">PDS em atraso</p><p className="text-3xl font-semibold">{atrasoPds.length}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Ações vencidas</p><p className="text-3xl font-semibold">{acoesVencidas[0]?.n ?? 0}</p></Cartao>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Projetos por fase">
          <ul className="space-y-2">
            {porFase.map(({ f, n }) => (
              <li key={f} className="flex items-center gap-2 text-sm">
                <span className="w-20 text-xs font-semibold">{f}</span>
                <div className="h-5 flex-1 rounded bg-slate-100"><div className="h-5 rounded" style={{ width: `${(n / max) * 100}%`, background: COR_FASE[f as Fase] }} /></div>
                <Link href={`/projetos?fase=${f}`} className="w-6 text-right hover:underline">{n}</Link>
              </li>
            ))}
          </ul>
        </Cartao>
        <Cartao titulo="Estado RAG (último PDS)">
          <div className="flex flex-wrap gap-6">
            {porRag.map(({ r, n }) => <div key={r} className="text-center"><p className="text-3xl font-semibold">{n}</p><Rag valor={r} /></div>)}
            <div className="text-center"><p className="text-3xl font-semibold">{semRag}</p><Rag valor={null} /></div>
          </div>
          <ul className="mt-3 space-y-1 text-sm">
            {projetos.filter((x) => x.p.rag === "vermelho").map(({ p }) => <li key={p.id}><Link href={`/projetos/${p.id}`} className="hover:underline"><span className="font-mono text-xs">{p.codigo}</span> {p.nome}</Link></li>)}
          </ul>
        </Cartao>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Top 5 riscos do portfolio">
          <Tabela cabecalho={["Sev.", "Risco", "Projeto"]} vazio={riscos.length === 0}>
            {riscos.map((r) => (
              <tr key={r.id}>
                <td className="px-2 py-1.5"><Etiqueta cor={severidade(r.probabilidade, r.impacto) >= 15 ? "vermelho" : "ambar"}>{severidade(r.probabilidade, r.impacto)}</Etiqueta></td>
                <td className="px-2 py-1.5">{r.descricao}</td>
                <td className="px-2 py-1.5"><Link href={`/projetos/${r.projetoId}/riscos`} className="font-mono text-xs hover:underline">{nome(r.projetoId)?.codigo}</Link></td>
              </tr>
            ))}
          </Tabela>
        </Cartao>
        <Cartao titulo="Gates pendentes e PDS em atraso">
          <ul className="space-y-1.5 text-sm">
            {gatesPend.map(({ g, f }) => {
              const p = nome(f.projetoId)!;
              return <li key={g.id} className="flex items-center gap-2"><FaseEtiqueta fase={f.tipo} /><Link href={`/projetos/${p.id}/ciclo`} className="hover:underline">{p.codigo} · {NOMES_GATE[f.tipo]}</Link></li>;
            })}
            {atrasoPds.map(({ p }) => <li key={p.id} className="flex items-center gap-2"><Etiqueta cor="ambar">PDS</Etiqueta><Link href={`/projetos/${p.id}/pds`} className="hover:underline">{p.codigo} · {p.nome}</Link></li>)}
            {gatesPend.length + atrasoPds.length === 0 && <li className="text-slate-500">Nada pendente.</li>}
          </ul>
        </Cartao>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo={`RAG declarado mais otimista do que os dados (${divergentes.length})`}>
          <ul className="space-y-1.5 text-sm">
            {divergentes.map(({ p }) => {
              const s = saude.get(p.id)!.saude;
              return (
                <li key={p.id}>
                  <Link href={`/projetos/${p.id}`} className="font-medium hover:underline"><span className="font-mono text-xs">{p.codigo}</span> {p.nome}</Link>
                  <span className="ml-2 inline-flex gap-2 align-middle"><Rag valor={p.rag} /> → <RagCalculado valor={s.global.cor} /></span>
                  <p className="text-xs text-slate-500">{s.global.motivos.slice(0, 2).join(" · ")}</p>
                </li>
              );
            })}
            {divergentes.length === 0 && <li className="text-slate-500">Nenhuma divergência entre o RAG declarado e os dados.</li>}
          </ul>
        </Cartao>
        <Cartao titulo={`Qualidade dos dados (${comLacunas.length} projeto(s) incompletos)`}>
          <ul className="space-y-1 text-sm">
            {comLacunas.slice(0, 10).map(({ p }) => (
              <li key={p.id}><Link href={`/projetos/${p.id}`} className="hover:underline"><span className="font-mono text-xs">{p.codigo}</span> {p.nome}</Link>
                <span className="text-xs text-slate-500"> · {saude.get(p.id)!.lacunas.join(", ")}</span></li>
            ))}
            {comLacunas.length > 10 && <li className="text-xs text-slate-500">e mais {comLacunas.length - 10}.</li>}
            {comLacunas.length === 0 && <li className="text-slate-500">Todos os projetos têm os dados mínimos para a fase.</li>}
          </ul>
          <p className="mt-2 text-xs text-slate-500">Sem estes dados a plataforma não consegue calcular prazo, custo e alertas.</p>
        </Cartao>
      </div>
      <Cartao titulo="Projetos">
        <Tabela cabecalho={["Código", "Projeto", "Portfolio", "Fase", "RAG declarado", "Saúde calculada", "Fim previsto"]} vazio={projetos.length === 0}>
          {projetos.sort((a, b) => a.p.numero - b.p.numero).map(({ p, pf }) => (
            <tr key={p.id}>
              <td className="px-2 py-1.5 font-mono text-xs">{p.codigo}</td>
              <td className="px-2 py-1.5"><Link href={`/projetos/${p.id}`} className="font-medium hover:underline">{p.nome}</Link></td>
              <td className="px-2 py-1.5">{pf}</td>
              <td className="px-2 py-1.5"><FaseEtiqueta fase={p.faseAtual} /></td>
              <td className="px-2 py-1.5"><Rag valor={p.rag} /></td>
              <td className="px-2 py-1.5"><RagCalculado valor={saude.get(p.id)?.saude.global.cor ?? null} /></td>
              <td className="px-2 py-1.5">{dataPT(p.fimPrevisto)}</td>
            </tr>
          ))}
        </Tabela>
      </Cartao>
    </div>
  );
}
