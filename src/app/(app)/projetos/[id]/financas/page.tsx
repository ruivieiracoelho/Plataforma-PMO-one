import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { totaisFinanceiros, euros } from "@/lib/dominio";
import { Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Tabela, dataHoraPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarLinhaCusto, aprovarOrcamento, atualizarLinhaCusto } from "@/app/acoes/entrega";

export default async function Financas({ params, searchParams }: PageProps<"/projetos/[id]/financas">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  if (!c.pode("ver_orcamento")) notFound();
  const [linhas, [orc], aprovador] = await Promise.all([
    db.select().from(schema.linhasCusto).where(eq(schema.linhasCusto.projetoId, id)).orderBy(asc(schema.linhasCusto.categoria), asc(schema.linhasCusto.criadoEm)),
    db.select().from(schema.orcamentos).where(eq(schema.orcamentos.projetoId, id)),
    db.select({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.utilizadores),
  ]);
  const t = totaisFinanceiros(linhas);
  const edita = c.pode("editar_projeto");
  const aprovado = orc?.aprovado ? Number(orc.valorAprovado) : null;
  const desvioAprov = aprovado != null ? t.previsao - aprovado : null;
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <p className="text-xs text-slate-500">Informação confidencial: visível só para Administrador, PMO, Gestor de Projeto e Sponsor.</p>
      <div className="grid gap-4 md:grid-cols-5">
        <Cartao><p className="text-xs uppercase text-slate-500">Orçado</p><p className="text-xl font-semibold">{euros(t.orcado)}</p><p className="text-xs text-slate-500">CAPEX {euros(t.capex)} · OPEX {euros(t.opex)}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Real</p><p className="text-xl font-semibold">{euros(t.real)}</p><p className="text-xs text-slate-500">{t.orcado ? Math.round((t.real / t.orcado) * 100) : 0}% do orçado</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Previsão final</p><p className="text-xl font-semibold">{euros(t.previsao)}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Orçamento aprovado</p><p className="text-xl font-semibold">{aprovado != null ? euros(aprovado) : "—"}</p>
          {orc?.aprovado && <p className="text-xs text-slate-500">{aprovador.find((a) => a.id === orc.aprovadoPor)?.nome} · {dataHoraPT(orc.aprovadoEm)}</p>}</Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Desvio (previsão − aprovado)</p>
          <p className={`text-xl font-semibold ${desvioAprov && desvioAprov > 0 ? "text-red-700" : "text-emerald-700"}`}>{desvioAprov == null ? "—" : `${desvioAprov > 0 ? "+" : ""}${euros(desvioAprov)}`}</p></Cartao>
      </div>
      <Cartao titulo="Linhas de custo" acoes={c.papeisAprovacao.length > 0 && linhas.length > 0 && (
        <form action={aprovarOrcamento}><input type="hidden" name="projetoId" value={id} /><Botao variante="secundario">{orc?.aprovado ? "Reaprovar com valores atuais" : "Aprovar orçamento"}</Botao></form>
      )}>
        <Tabela cabecalho={["Categoria", "Descrição", "Natureza", "Horas × rate", "Orçado", "Real", "Previsão", ""]} vazio={linhas.length === 0}>
          {linhas.map((l) => (
            <tr key={l.id}>
              <td className="px-2 py-1.5"><Etiqueta cor={l.categoria === "interno" ? "azul" : l.categoria === "fornecedor" ? "ambar" : "slate"}>{l.categoria}</Etiqueta></td>
              <td className="px-2 py-1.5">{l.descricao}{l.fornecedor && <span className="block text-xs text-slate-500">{l.fornecedor}</span>}</td>
              <td className="px-2 py-1.5 uppercase text-xs">{l.natureza}</td>
              <td className="px-2 py-1.5 text-xs">{l.horas ? `${Number(l.horas)} h × ${euros(l.rate)}` : "—"}</td>
              <td className="px-2 py-1.5">{euros(l.orcado)}</td>
              <td colSpan={3} className="px-2 py-1.5">
                <form action={atualizarLinhaCusto} className="flex items-center gap-1 text-xs">
                  <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={l.id} />
                  <input name="real" defaultValue={Number(l.real)} disabled={!edita} className="w-24 rounded border border-slate-300 px-1 py-0.5" aria-label="Real" />
                  <input name="previsao" defaultValue={Number(l.previsao)} disabled={!edita} className="w-24 rounded border border-slate-300 px-1 py-0.5" aria-label="Previsão" />
                  {edita && <><Botao variante="fantasma" className="text-xs">OK</Botao><Botao variante="fantasma" className="text-xs text-red-700" name="eliminar" value="1">Eliminar</Botao></>}
                </form>
              </td>
            </tr>
          ))}
        </Tabela>
        {edita && (
          <form action={adicionarLinhaCusto} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-5 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Categoria"><Selecao name="categoria"><option value="interno">Equipa interna</option><option value="fornecedor">Fornecedor</option><option value="outro">Outro</option></Selecao></Campo>
            <div className="sm:col-span-2"><Campo rotulo="Descrição"><Entrada name="descricao" required placeholder="ex.: Analista SAP · testes de aceitação" /></Campo></div>
            <Campo rotulo="Fornecedor"><Entrada name="fornecedor" /></Campo>
            <Campo rotulo="Natureza"><Selecao name="natureza"><option value="capex">CAPEX</option><option value="opex">OPEX</option></Selecao></Campo>
            <Campo rotulo="Horas (interno)"><Entrada name="horas" inputMode="decimal" /></Campo>
            <Campo rotulo="Rate EUR/h (interno)"><Entrada name="rate" inputMode="decimal" /></Campo>
            <Campo rotulo="Orçado (EUR)" ajuda="Vazio no interno = horas × rate"><Entrada name="orcado" inputMode="decimal" /></Campo>
            <Campo rotulo="Real (EUR)"><Entrada name="real" inputMode="decimal" defaultValue="0" /></Campo>
            <Botao>Adicionar</Botao>
          </form>
        )}
        <p className="mt-2 text-xs text-slate-500">Estimativa de equipas internas: horas por colaborador × rate fixa, considerando férias, concorrência com BAU e janelas específicas (ex.: testes de aceitação).</p>
      </Cartao>
    </div>
  );
}
