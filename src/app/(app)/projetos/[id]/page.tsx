import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina, estadoChecklist, faseDoProjeto } from "@/lib/servico";
import { NOMES_GATE, nomeDocumento, severidade, segmentosRoadmap, COR_FASE } from "@/lib/dominio";
import { AreaTexto, Botao, Campo, Cartao, Entrada, Selecao, dataPT, Rag } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { alterarEstadoProjeto, atualizarProjeto } from "@/app/acoes/projeto";
import Link from "next/link";
import { saudeDoProjeto } from "@/lib/saude-dados";
import { ABA_DA_CHAVE } from "@/lib/navegacao-projeto";
import { CartaoSaude } from "@/components/saude";

export default async function VisaoGeral({ params, searchParams }: PageProps<"/projetos/[id]">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const p = c.projeto;
  const edita = c.pode("editar_projeto");
  const gerePortfolio = c.u.papelGlobal === "admin" || c.u.papelGlobal === "pmo";
  const fase = await faseDoProjeto(id, p.faseAtual);
  const [programas, fases, checklist, riscosTop, acoesAbertas, ultimoPds, [gate], equipa] = await Promise.all([
    db.select().from(schema.programas).where(eq(schema.programas.portfolioId, p.portfolioId)).orderBy(asc(schema.programas.nome)),
    db.select().from(schema.fases).where(eq(schema.fases.projetoId, id)).orderBy(asc(schema.fases.ordem)),
    estadoChecklist(fase.id, id),
    db.select().from(schema.riscos).where(and(eq(schema.riscos.projetoId, id), ne(schema.riscos.estado, "fechado")))
      .orderBy(desc(sql`${schema.riscos.probabilidade} * ${schema.riscos.impacto}`)).limit(3),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.registos).where(and(eq(schema.registos.projetoId, id), eq(schema.registos.tipo, "acao"), ne(schema.registos.estado, "fechado"))),
    db.select().from(schema.pds).where(and(eq(schema.pds.projetoId, id), eq(schema.pds.submetido, true))).orderBy(desc(schema.pds.data)).limit(1),
    db.select().from(schema.gates).where(eq(schema.gates.faseId, fase.id)),
    db.select({ papel: schema.membrosProjeto.papel, nome: schema.utilizadores.nome }).from(schema.membrosProjeto)
      .innerJoin(schema.utilizadores, eq(schema.membrosProjeto.utilizadorId, schema.utilizadores.id)).where(eq(schema.membrosProjeto.projetoId, id)),
  ]);
  const { saude, lacunas } = await saudeDoProjeto(p);
  const emFalta = checklist.filter((i) => !i.completo).sort((a, b) => Number(b.obrigatorio) - Number(a.obrigatorio));
  const obrig = checklist.filter((i) => i.obrigatorio);
  const feitos = obrig.filter((i) => i.completo).length;
  const segs = segmentosRoadmap(fases, p.faseAtual, p.estado === "encerrado");
  const ini = segs[0]?.inicio, fim = segs.at(-1)?.fim;
  const total = ini && fim ? Math.max(1, (Date.parse(fim) - Date.parse(ini))) : 1;
  const papelNome = { gestor: "Gestor", owner: "Owner", sponsor: "Sponsor", membro: "Membro", steering: "Steering" } as const;

  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao titulo="Fase atual">
          <p className="text-sm">{NOMES_GATE[p.faseAtual]}</p>
          <p className="mt-1 text-sm text-slate-600">Checklist obrigatória: <strong>{feitos}/{obrig.length}</strong> · Gate: {gate?.estado.replace("_", " ")}</p>
          <Link href={`/projetos/${id}/ciclo`} className="mt-2 inline-block text-sm text-slate-700 underline">Abrir ciclo de vida</Link>
        </Cartao>
        <Cartao titulo="Último PDS">
          {ultimoPds[0] ? (<><p className="text-sm">{dataPT(ultimoPds[0].data)}</p><div className="mt-1"><Rag valor={ultimoPds[0].ragGlobal} /></div></>) : <p className="text-sm text-slate-500">Ainda sem PDS submetido.</p>}
          <p className="mt-2 text-sm text-slate-600">Ações em aberto: <strong>{acoesAbertas[0].n}</strong></p>
        </Cartao>
        <Cartao titulo="Equipa principal">
          <ul className="space-y-0.5 text-sm">{equipa.filter((e) => e.papel !== "membro").map((e, i) => <li key={i}><span className="text-slate-500">{papelNome[e.papel]}:</span> {e.nome}</li>)}</ul>
          {equipa.length === 0 && <p className="text-sm text-slate-500">Sem equipa definida.</p>}
        </Cartao>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CartaoSaude saude={saude} lacunas={lacunas} declarado={p.rag} />
        <Cartao titulo={`Próximos passos até ao ${NOMES_GATE[p.faseAtual].split(" · ")[0]}`}>
          {emFalta.length === 0 ? (
            <p className="text-sm text-slate-600">Checklist da fase completa. {gate?.estado === "nao_iniciado" || gate?.estado === "rejeitado" ? <Link href={`/projetos/${id}/ciclo`} className="underline">Pedir aprovação do gate</Link> : `Gate: ${gate?.estado.replace("_", " ")}.`}</p>
          ) : (
            <ol className="space-y-1.5 text-sm">
              {emFalta.slice(0, 6).map((i) => (
                <li key={i.id} className="flex items-start gap-2">
                  <span className={`mt-1 inline-block h-2 w-2 shrink-0 rounded-full ${i.obrigatorio ? "bg-red-500" : "bg-slate-300"}`} aria-hidden />
                  <span>
                    <Link href={`/projetos/${id}/${i.chave && ABA_DA_CHAVE[i.chave] ? ABA_DA_CHAVE[i.chave] : "ciclo"}`} className="font-medium hover:underline">{i.descricao}</Link>
                    {i.detalhe && <span className="text-slate-500"> · {i.detalhe}</span>}
                    {!i.obrigatorio && <span className="text-slate-400"> · opcional</span>}
                  </span>
                </li>
              ))}
              {emFalta.length > 6 && <li className="text-slate-500"><Link href={`/projetos/${id}/ciclo`} className="hover:underline">e mais {emFalta.length - 6} na checklist</Link></li>}
            </ol>
          )}
        </Cartao>
      </div>

      {segs.length > 0 && (
        <Cartao titulo="Calendário por fases">
          <div className="relative h-8 w-full overflow-hidden rounded bg-slate-100">
            {segs.map((s) => (
              <div key={s.tipo} title={`${s.tipo}: ${dataPT(s.inicio)} – ${dataPT(s.fim)}`}
                className="absolute top-0 flex h-full items-center justify-center text-[11px] font-semibold text-white"
                style={{ left: `${((Date.parse(s.inicio) - Date.parse(ini!)) / total) * 100}%`, width: `${Math.max(1, ((Date.parse(s.fim) - Date.parse(s.inicio) + 86400000) / total) * 100)}%`, background: COR_FASE[s.tipo], opacity: s.real || s.atual ? 1 : 0.55, borderRight: "1px solid white" }}>
                {s.tipo}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">{dataPT(ini)} – {dataPT(fim)} · fases futuras a cor mais clara</p>
        </Cartao>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao titulo="Riscos principais" className="lg:col-span-1">
          <ul className="space-y-1 text-sm">{riscosTop.map((r) => <li key={r.id}><strong>{severidade(r.probabilidade, r.impacto)}</strong> · {r.descricao}</li>)}</ul>
          {riscosTop.length === 0 && <p className="text-sm text-slate-500">Sem riscos abertos.</p>}
        </Cartao>
        <Cartao titulo="Nomenclatura" className="lg:col-span-2">
          <p className="text-sm text-slate-600">Exemplos de nomes de documentos para este projeto:</p>
          <ul className="mt-1 font-mono text-xs">{["CHR", "DRN", "RFP", "PDS", "KOF"].map((t) => <li key={t}>{nomeDocumento(p.codigo, p.nome, t, "docx")}</li>)}</ul>
        </Cartao>
      </div>

      <Cartao titulo="Dados gerais">
        <form action={atualizarProjeto} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="projetoId" value={id} />
          <fieldset disabled={!edita} className="contents">
            <div className="sm:col-span-2"><Campo rotulo="Nome"><Entrada name="nome" defaultValue={p.nome} required /></Campo></div>
            <div className="sm:col-span-2"><Campo rotulo="Descrição"><AreaTexto name="descricao" defaultValue={p.descricao ?? ""} rows={3} /></Campo></div>
            <Campo rotulo="Programa">
              <Selecao name="programaId" defaultValue={p.programaId ?? ""}><option value="">—</option>{programas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecao>
            </Campo>
            <Campo rotulo="Metodologia">
              <Selecao name="metodologia" defaultValue={p.metodologia}><option value="waterfall">Waterfall</option><option value="scrum">Scrum</option><option value="kanban">Kanban</option></Selecao>
            </Campo>
            <Campo rotulo="Início previsto"><Entrada type="date" name="inicioPrevisto" defaultValue={p.inicioPrevisto ?? ""} /></Campo>
            <Campo rotulo="Fim previsto"><Entrada type="date" name="fimPrevisto" defaultValue={p.fimPrevisto ?? ""} /></Campo>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confidencial" defaultChecked={p.confidencial} /> Confidencial</label>
            {edita && <div className="sm:col-span-2"><Botao>Guardar</Botao></div>}
          </fieldset>
        </form>
      </Cartao>

      {gerePortfolio && (
        <Cartao titulo="Estado do projeto (PMO)">
          <div className="flex flex-wrap gap-2">
            {p.estado === "ativo" && <form action={alterarEstadoProjeto}><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="acao" value="suspender" /><Botao variante="secundario">Suspender</Botao></form>}
            {p.estado === "suspenso" && <form action={alterarEstadoProjeto}><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="acao" value="retomar" /><Botao variante="secundario">Retomar</Botao></form>}
            {["ativo", "suspenso", "rascunho"].includes(p.estado) && <form action={alterarEstadoProjeto}><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="acao" value="cancelar" /><Botao variante="perigo">Cancelar projeto</Botao></form>}
            {["cancelado", "encerrado"].includes(p.estado) && <p className="text-sm text-slate-500">Projeto {p.estado}. Sem transições disponíveis.</p>}
          </div>
        </Cartao>
      )}
    </div>
  );
}
