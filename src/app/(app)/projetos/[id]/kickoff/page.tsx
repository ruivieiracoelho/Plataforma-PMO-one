import { Fragment } from "react";
import { and, asc, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { DESCRICAO_FASE, assuntoEmail, euros, severidade, totaisFinanceiros } from "@/lib/dominio";
import { Cartao, FaseEtiqueta, dataPT } from "@/components/ui";
import BotaoImprimir from "@/components/botao-imprimir";

const PAPEIS = { gestor: "Gestor de Projeto", owner: "Owner", sponsor: "Sponsor", membro: "Equipa", steering: "Steering" } as const;

export default async function Kickoff({ params }: PageProps<"/projetos/[id]/kickoff">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const p = c.projeto;
  const [[charter], membros, fases, marcos, reqs, comunicacao, riscos, custos, reunioes] = await Promise.all([
    db.select().from(schema.charters).where(eq(schema.charters.projetoId, id)),
    db.select({ papel: schema.membrosProjeto.papel, nome: schema.utilizadores.nome }).from(schema.membrosProjeto)
      .innerJoin(schema.utilizadores, eq(schema.membrosProjeto.utilizadorId, schema.utilizadores.id)).where(eq(schema.membrosProjeto.projetoId, id)),
    db.select().from(schema.fases).where(eq(schema.fases.projetoId, id)).orderBy(asc(schema.fases.ordem)),
    db.select().from(schema.tarefas).where(and(eq(schema.tarefas.projetoId, id), eq(schema.tarefas.marco, true))).orderBy(asc(schema.tarefas.fim)),
    db.select().from(schema.requisitos).where(and(eq(schema.requisitos.projetoId, id), ne(schema.requisitos.estado, "rejeitado"))).orderBy(asc(schema.requisitos.numero)),
    db.select().from(schema.planoComunicacao).where(eq(schema.planoComunicacao.projetoId, id)),
    db.select().from(schema.riscos).where(and(eq(schema.riscos.projetoId, id), ne(schema.riscos.estado, "fechado"))),
    db.select().from(schema.linhasCusto).where(eq(schema.linhasCusto.projetoId, id)),
    db.select().from(schema.atividades).where(and(eq(schema.atividades.projetoId, id), eq(schema.atividades.tipo, "reuniao"))).orderBy(asc(schema.atividades.data)),
  ]);
  // Orçamento só aparece se o projeto não for confidencial e o utilizador o puder ver (a página é para circular).
  const mostrarOrcamento = !p.confidencial && c.pode("ver_orcamento") && custos.length > 0;
  const t = totaisFinanceiros(custos);
  const topRiscos = riscos.sort((a, b) => severidade(b.probabilidade, b.impacto) - severidade(a.probabilidade, a.impacto)).slice(0, 5);
  const porPapel = (k: keyof typeof PAPEIS) => membros.filter((m) => m.papel === k).map((m) => m.nome).join(", ") || "—";
  const txt = (s: string | null | undefined) => s ? <p className="whitespace-pre-line text-sm">{s}</p> : <p className="text-sm text-slate-400">Por preencher.</p>;
  return (
    <div className="space-y-4">
      <div className="nao-imprimir flex items-center justify-between">
        <p className="text-sm text-slate-600">Resumo para a reunião de kick-off, gerado a partir do charter, equipa, DRN, plano e comunicação. Assunto sugerido: <span className="font-mono text-xs">{assuntoEmail(p.codigo, p.nome, "Kick-off")}</span></p>
        <BotaoImprimir />
      </div>
      <header className="border-b border-slate-200 pb-3">
        <p className="font-mono text-sm text-slate-500">{p.codigo}</p>
        <h2 className="text-2xl font-semibold">Kick-off · {p.nome}</h2>
        <p className="text-sm text-slate-600">{dataPT(p.inicioPrevisto)} a {dataPT(p.fimPrevisto)} · metodologia {p.metodologia}</p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <Cartao titulo="Porquê (AS IS)">{txt(charter?.asIs ?? p.descricao)}</Cartao>
        <Cartao titulo="Para onde vamos (TO BE)">{txt(charter?.toBe)}</Cartao>
        <Cartao titulo="Benefícios esperados">{txt(charter?.macroBeneficios)}</Cartao>
        <Cartao titulo="Equipa e papéis">
          <dl className="grid grid-cols-[9rem_1fr] gap-y-1 text-sm">
            {(Object.keys(PAPEIS) as (keyof typeof PAPEIS)[]).map((k) => <Fragment key={k}><dt className="text-slate-500">{PAPEIS[k]}</dt><dd>{porPapel(k)}</dd></Fragment>)}
          </dl>
        </Cartao>
      </div>
      <Cartao titulo={`Âmbito (${reqs.length} requisito(s))`}>
        {reqs.length === 0 ? txt(null) : (
          <ul className="grid gap-1 text-sm md:grid-cols-2">
            {reqs.map((r) => <li key={r.id}><span className="font-mono text-xs text-slate-500">R{r.numero}</span> {r.descricao} {r.prioridade !== "mandatorio" && <span className="text-xs text-slate-500">(nice-to-have)</span>}</li>)}
          </ul>
        )}
      </Cartao>
      <div className="grid gap-4 md:grid-cols-2">
        <Cartao titulo="Calendário">
          <ul className="space-y-1 text-sm">
            {fases.map((f) => <li key={f.id} className="flex items-center gap-2"><FaseEtiqueta fase={f.tipo} /> <span className="text-slate-600">{DESCRICAO_FASE[f.tipo]}</span><span className="ml-auto tabular-nums">{dataPT(f.inicioPrevisto)} a {dataPT(f.fimPrevisto)}</span></li>)}
          </ul>
          {marcos.length > 0 && <><h4 className="mt-3 text-xs font-semibold uppercase text-slate-500">Marcos</h4>
            <ul className="text-sm">{marcos.map((m) => <li key={m.id} className="flex justify-between"><span>{m.nome}</span><span className="tabular-nums">{dataPT(m.fim)}</span></li>)}</ul></>}
        </Cartao>
        <Cartao titulo="Principais riscos">
          {topRiscos.length === 0 ? txt(charter?.riscosPotenciais) : (
            <ul className="space-y-1 text-sm">{topRiscos.map((r) => <li key={r.id}><b className="tabular-nums">{severidade(r.probabilidade, r.impacto)}</b> · {r.descricao}{r.mitigacao && <span className="text-slate-500"> → {r.mitigacao}</span>}</li>)}</ul>
          )}
        </Cartao>
      </div>
      <Cartao titulo="Comunicação e reuniões">
        {comunicacao.length === 0 && reunioes.length === 0 ? txt(null) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-1">Para quem</th><th>O quê</th><th>Frequência</th><th>Canal</th><th>Responsável</th></tr></thead>
            <tbody>
              {comunicacao.map((m) => <tr key={m.id} className="border-t border-slate-100"><td className="py-1">{m.destinatario}</td><td>{m.conteudo}</td><td>{m.frequencia}</td><td>{m.canal}</td><td>{m.responsavel ?? "—"}</td></tr>)}
              {reunioes.map((r) => <tr key={r.id} className="border-t border-slate-100"><td className="py-1">{r.participantes ?? "—"}</td><td>{r.titulo}</td><td>{r.data ? dataPT(r.data) : "—"}</td><td>{r.subtipo ?? "Reunião"}</td><td>{r.responsavel ?? "—"}</td></tr>)}
            </tbody>
          </table>
        )}
      </Cartao>
      {mostrarOrcamento && (
        <Cartao titulo="Orçamento">
          <p className="text-sm">Total orçado <b>{euros(t.orcado)}</b> (CAPEX {euros(t.capex)} · OPEX {euros(t.opex)})</p>
        </Cartao>
      )}
    </div>
  );
}
