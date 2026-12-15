import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { totaisFinanceiros, euros, desvioDias, dataISO } from "@/lib/dominio";
import { AreaTexto, Botao, Campo, Cartao, Entrada, Etiqueta, Tabela, dataHoraPT, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { aceitarDeliverable, adicionarDeliverable, adicionarLicao, darSignoff, guardarEncerramento } from "@/app/acoes/entrega";

type Snap = { fimPrevisto: string | null; custoOrcado: number };

export default async function Fecho({ params, searchParams }: PageProps<"/projetos/[id]/fecho">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const p = c.projeto;
  const [dels, [enc], licoes, bases, custos, bens, utilizadores, [reqs], crs] = await Promise.all([
    db.select().from(schema.deliverables).where(eq(schema.deliverables.projetoId, id)).orderBy(asc(schema.deliverables.criadoEm)),
    db.select().from(schema.encerramentos).where(eq(schema.encerramentos.projetoId, id)),
    db.select().from(schema.licoesAprendidas).where(eq(schema.licoesAprendidas.projetoId, id)).orderBy(desc(schema.licoesAprendidas.criadoEm)),
    db.select().from(schema.baselines).where(eq(schema.baselines.projetoId, id)).orderBy(asc(schema.baselines.criadoEm)),
    db.select().from(schema.linhasCusto).where(eq(schema.linhasCusto.projetoId, id)),
    db.select().from(schema.beneficios).where(eq(schema.beneficios.projetoId, id)),
    db.select({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.utilizadores),
    db.select({ n: schema.requisitos.id }).from(schema.requisitos).where(eq(schema.requisitos.projetoId, id)).then((r) => [r.length]),
    db.select().from(schema.changeRequests).where(eq(schema.changeRequests.projetoId, id)),
  ]);
  const nome = (uid: string | null) => utilizadores.find((u) => u.id === uid)?.nome ?? "—";
  const primeira = bases[0]?.snapshot as Snap | undefined;
  const t = totaisFinanceiros(custos);
  const fimReal = p.estado === "encerrado" ? p.atualizadoEm.toISOString().slice(0, 10) : null;
  const dPrazo = desvioDias(fimReal ?? p.fimPrevisto, primeira?.fimPrevisto ?? null);
  const edita = c.pode("editar_projeto");
  const aceita = (c.papeis.includes("owner") || c.papeisAprovacao.length > 0) && c.u.papelGlobal !== "leitor";
  const verCusto = c.pode("ver_orcamento");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Deliverables e aceitação formal">
          <ul className="space-y-1.5 text-sm">
            {dels.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2">
                <span>{d.nome}</span>
                {d.aceite ? <span className="text-xs"><Etiqueta cor="verde">Aceite</Etiqueta> {nome(d.aceitePor)} · {dataPT(d.aceiteEm)}</span>
                  : aceita ? <form action={aceitarDeliverable}><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={d.id} /><Botao variante="secundario" className="text-xs">Aceitar</Botao></form>
                  : <Etiqueta cor="ambar">Por aceitar</Etiqueta>}
              </li>
            ))}
            {dels.length === 0 && <li className="text-slate-500">Sem deliverables.</li>}
          </ul>
          {edita && <form action={adicionarDeliverable} className="mt-3 flex gap-2"><input type="hidden" name="projetoId" value={id} /><Entrada name="nome" required placeholder="Novo deliverable" /><Botao>Adicionar</Botao></form>}
        </Cartao>
        <Cartao titulo="Sign-off do Owner">
          {enc?.signoffEm ? (
            <p className="text-sm"><Etiqueta cor="verde">Sign-off dado</Etiqueta> por {nome(enc.signoffPor)} em {dataHoraPT(enc.signoffEm)}{enc.notaSignoff && <span className="block text-slate-600">{enc.notaSignoff}</span>}</p>
          ) : c.papeis.includes("owner") && c.u.papelGlobal !== "leitor" ? (
            <form action={darSignoff} className="space-y-2"><input type="hidden" name="projetoId" value={id} /><AreaTexto name="nota" rows={2} placeholder="Observações (opcional)" /><Botao>Dar sign-off</Botao>
              <p className="text-xs text-slate-500">Confirma que os deliverables foram verificados e a estabilização concluída.</p></form>
          ) : <p className="text-sm text-slate-500">Aguarda sign-off do Owner de negócio.</p>}
        </Cartao>
      </div>
      <Cartao titulo="Retrospetiva: planeado vs real">
        <Tabela cabecalho={["Dimensão", "Planeado (1.ª baseline)", "Real / atual", "Desvio"]}>
          <tr><td className="px-2 py-1.5 font-medium">Prazo (fim)</td><td className="px-2 py-1.5">{dataPT(primeira?.fimPrevisto)}</td><td className="px-2 py-1.5">{dataPT(fimReal ?? p.fimPrevisto)}</td><td className="px-2 py-1.5">{dPrazo == null ? "—" : `${dPrazo > 0 ? "+" : ""}${dPrazo} dias`}</td></tr>
          <tr><td className="px-2 py-1.5 font-medium">Custo</td><td className="px-2 py-1.5">{verCusto ? (primeira ? euros(primeira.custoOrcado) : "—") : "Confidencial"}</td><td className="px-2 py-1.5">{verCusto ? euros(t.real || t.previsao) : "Confidencial"}</td><td className="px-2 py-1.5">{verCusto && primeira?.custoOrcado ? `${Math.round(((t.real || t.previsao) / primeira.custoOrcado - 1) * 100)}%` : "—"}</td></tr>
          <tr><td className="px-2 py-1.5 font-medium">Âmbito</td><td className="px-2 py-1.5">{reqs} requisito(s)</td><td className="px-2 py-1.5">{crs.filter((x) => x.estado === "aprovado").length} change request(s) aprovado(s)</td><td className="px-2 py-1.5">—</td></tr>
          <tr><td className="px-2 py-1.5 font-medium">Benefícios</td><td className="px-2 py-1.5">{bens.length} previsto(s)</td><td className="px-2 py-1.5" colSpan={2}>Medição real no separador Benefícios e alinhamento</td></tr>
        </Tabela>
        <form action={guardarEncerramento} className="mt-4 grid gap-3 md:grid-cols-2">
          <input type="hidden" name="projetoId" value={id} />
          <fieldset disabled={!edita} className="contents">
            <Campo rotulo="Âmbito: o que foi e não foi entregue"><AreaTexto name="retroAmbito" rows={3} defaultValue={enc?.retroAmbito ?? ""} /></Campo>
            <Campo rotulo="Retrospetiva geral"><AreaTexto name="retroGeral" rows={3} defaultValue={enc?.retroGeral ?? ""} /></Campo>
            <Campo rotulo="Handover (equipa recetora, itens, estado)"><AreaTexto name="handover" rows={3} defaultValue={enc?.handover ?? ""} /></Campo>
            <Campo rotulo="Comunicação de fecho" ajuda={`Assunto sugerido: [${p.codigo} - ${p.nome}] Encerramento do projeto`}><AreaTexto name="comunicacaoFecho" rows={3} defaultValue={enc?.comunicacaoFecho ?? ""} /></Campo>
            {edita && <div><Botao>Guardar</Botao></div>}
          </fieldset>
        </form>
      </Cartao>
      <Cartao titulo={`Lições aprendidas (${licoes.length})`}>
        <ul className="space-y-2 text-sm">
          {licoes.map((l) => <li key={l.id} className="rounded border border-slate-200 p-2"><Etiqueta>{l.categoria}</Etiqueta> <strong>{l.oQueCorreu}</strong><span className="block text-slate-600">→ {l.recomendacao}</span>{l.etiquetas && <span className="text-xs text-slate-500">#{l.etiquetas.split(",").map((e) => e.trim()).join(" #")}</span>}</li>)}
        </ul>
        {c.u.papelGlobal !== "leitor" && (c.pode("editar_projeto") || c.papeis.length > 0) && (
          <form action={adicionarLicao} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 md:grid-cols-4 md:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Categoria"><Entrada name="categoria" required list="cats" /></Campo>
            <datalist id="cats">{["Planeamento", "Requisitos", "Fornecedores", "Comunicação", "Testes", "Gestão de mudança", "Equipa", "Tecnologia"].map((x) => <option key={x} value={x} />)}</datalist>
            <Campo rotulo="O que aconteceu"><Entrada name="oQueCorreu" required /></Campo>
            <Campo rotulo="Recomendação para o futuro"><Entrada name="recomendacao" required /></Campo>
            <Campo rotulo="Etiquetas (vírgulas)"><Entrada name="etiquetas" /></Campo>
            <Botao>Registar lição</Botao>
          </form>
        )}
      </Cartao>
      <p className="text-xs text-slate-500">Hoje: {dataPT(dataISO(new Date()))}</p>
    </div>
  );
}
