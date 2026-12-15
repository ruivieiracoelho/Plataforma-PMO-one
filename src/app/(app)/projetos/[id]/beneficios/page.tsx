import { asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { roi, scorePonderado, totaisFinanceiros, euros } from "@/lib/dominio";
import { AreaTexto, Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Tabela, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarBeneficio, guardarAlinhamento, medirBeneficio } from "@/app/acoes/planeamento";

const TIPOS = { financeiro: "Financeiro", eficiencia: "Eficiência", risco: "Redução de risco", satisfacao: "Satisfação", regulatorio: "Regulatório", outro: "Outro" } as const;

export default async function Beneficios({ params, searchParams }: PageProps<"/projetos/[id]/beneficios">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const [bens, criterios, pont, objetivos, ligados, custos, [orc]] = await Promise.all([
    db.select().from(schema.beneficios).where(eq(schema.beneficios.projetoId, id)).orderBy(asc(schema.beneficios.criadoEm)),
    db.select().from(schema.criteriosScoring).where(eq(schema.criteriosScoring.ativo, true)).orderBy(asc(schema.criteriosScoring.ordem)),
    db.select().from(schema.pontuacoes).where(eq(schema.pontuacoes.projetoId, id)),
    db.select().from(schema.objetivosEstrategicos).where(eq(schema.objetivosEstrategicos.ativo, true)).orderBy(asc(schema.objetivosEstrategicos.nome)),
    db.select().from(schema.projetoObjetivos).where(eq(schema.projetoObjetivos.projetoId, id)),
    db.select().from(schema.linhasCusto).where(eq(schema.linhasCusto.projetoId, id)),
    db.select().from(schema.orcamentos).where(eq(schema.orcamentos.projetoId, id)),
  ]);
  const medicoes = bens.length ? await db.select().from(schema.medicoesBeneficio).where(inArray(schema.medicoesBeneficio.beneficioId, bens.map((b) => b.id))).orderBy(desc(schema.medicoesBeneficio.data)) : [];
  const edita = c.pode("editar_projeto");
  const verCusto = c.pode("ver_orcamento");
  const horizonte = orc?.horizonteAnos ?? 3;
  const custo = totaisFinanceiros(custos).previsao;
  const benAnual = bens.filter((b) => b.tipo === "financeiro" && b.natureza === "quantitativo").reduce((a, b) => a + Number(b.valorPrevisto ?? 0), 0);
  const r = roi(benAnual, horizonte, custo);
  const vals = Object.fromEntries(pont.map((p) => [p.criterioId, p.valor]));
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 md:grid-cols-3">
        <Cartao><p className="text-xs uppercase text-slate-500">Benefício financeiro anual previsto</p><p className="text-2xl font-semibold">{euros(benAnual)}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">ROI no horizonte de {horizonte} ano(s)</p><p className="text-2xl font-semibold">{verCusto ? (r == null ? "—" : `${Math.round(r * 100)}%`) : "Confidencial"}</p>
          {verCusto && <p className="text-xs text-slate-500">(benefício anual × {horizonte} − custo previsto {euros(custo)}) ÷ custo</p>}</Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Score de priorização</p><p className="text-2xl font-semibold">{scorePonderado(criterios, vals)} / 100</p></Cartao>
      </div>
      <Cartao titulo="Benefícios">
        <Tabela cabecalho={["Benefício", "Tipo", "Lógica de cálculo", "Previsto", "Medido (último)", "Responsável", "Data prevista"]} vazio={bens.length === 0}>
          {bens.map((b) => {
            const ms = medicoes.filter((m) => m.beneficioId === b.id);
            return (
              <tr key={b.id} className="align-top">
                <td className="px-2 py-1.5">{b.descricao}<br /><Etiqueta>{b.natureza}</Etiqueta></td>
                <td className="px-2 py-1.5">{TIPOS[b.tipo as keyof typeof TIPOS] ?? b.tipo}</td>
                <td className="px-2 py-1.5 text-xs text-slate-600">{b.logicaCalculo ?? "—"}</td>
                <td className="px-2 py-1.5">{b.valorPrevisto ? `${Number(b.valorPrevisto).toLocaleString("pt-PT")} ${b.unidade ?? ""}` : "—"}</td>
                <td className="px-2 py-1.5">{ms[0] ? <>{Number(ms[0].valorReal).toLocaleString("pt-PT")} {b.unidade ?? ""}<br /><span className="text-xs text-slate-500">{dataPT(ms[0].data)}</span></> : "—"}
                  {edita && b.natureza === "quantitativo" && (
                    <form action={medirBeneficio} className="mt-1 flex gap-1">
                      <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="beneficioId" value={b.id} />
                      <input type="date" name="data" required defaultValue={new Date().toISOString().slice(0, 10)} className="w-32 rounded border border-slate-300 text-xs" aria-label="Data da medição" />
                      <input name="valorReal" required placeholder="valor" className="w-20 rounded border border-slate-300 px-1 text-xs" aria-label="Valor medido" />
                      <Botao variante="fantasma" className="text-xs">Medir</Botao>
                    </form>
                  )}
                </td>
                <td className="px-2 py-1.5">{b.responsavel ?? "—"}</td>
                <td className="px-2 py-1.5">{dataPT(b.dataPrevista)}</td>
              </tr>
            );
          })}
        </Tabela>
        {edita && (
          <form action={adicionarBeneficio} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 md:grid-cols-4 md:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <div className="md:col-span-2"><Campo rotulo="Descrição"><Entrada name="descricao" required /></Campo></div>
            <Campo rotulo="Tipo"><Selecao name="tipo">{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Selecao></Campo>
            <Campo rotulo="Natureza"><Selecao name="natureza"><option value="quantitativo">Quantitativo</option><option value="qualitativo">Qualitativo</option></Selecao></Campo>
            <div className="md:col-span-2"><Campo rotulo="Lógica de cálculo" ajuda="ex.: horas poupadas por mês × 12 × custo/hora"><AreaTexto name="logicaCalculo" rows={2} /></Campo></div>
            <Campo rotulo="Valor previsto (anual)"><Entrada name="valorPrevisto" inputMode="decimal" /></Campo>
            <Campo rotulo="Unidade"><Entrada name="unidade" placeholder="EUR, horas, %" /></Campo>
            <Campo rotulo="Responsável"><Entrada name="responsavel" /></Campo>
            <Campo rotulo="Data prevista de realização"><Entrada type="date" name="dataPrevista" /></Campo>
            <Botao>Adicionar benefício</Botao>
          </form>
        )}
        <p className="mt-2 text-xs text-slate-500">O ROI considera os benefícios financeiros quantitativos (valor anual) no horizonte definido e o custo previsto do separador Finanças.</p>
      </Cartao>
      <Cartao titulo="Alinhamento estratégico e pontuação">
        <form action={guardarAlinhamento} className="grid gap-4 md:grid-cols-2">
          <input type="hidden" name="projetoId" value={id} />
          <fieldset disabled={!edita}>
            <p className="mb-1 text-sm font-medium">Objetivos estratégicos servidos</p>
            {objetivos.map((o) => <label key={o.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="objetivo" value={o.id} defaultChecked={ligados.some((l) => l.objetivoId === o.id)} /> {o.nome}</label>)}
            {objetivos.length === 0 && <p className="text-sm text-slate-500">O PMO ainda não definiu objetivos (página Priorização).</p>}
            <div className="mt-3 w-40"><Campo rotulo="Horizonte do ROI (anos)"><Entrada type="number" name="horizonteAnos" min={1} max={10} defaultValue={horizonte} /></Campo></div>
          </fieldset>
          <fieldset disabled={!edita}>
            <p className="mb-1 text-sm font-medium">Pontuação por critério (0 a 5)</p>
            {criterios.map((cr) => (
              <label key={cr.id} className="flex items-center justify-between gap-2 py-0.5 text-sm">
                <span>{cr.nome} <span className="text-xs text-slate-500">({cr.peso}%)</span></span>
                <select name={`crit:${cr.id}`} defaultValue={vals[cr.id]?.toString() ?? ""} className="rounded border border-slate-300 text-sm" aria-label={cr.nome}>
                  <option value="">—</option>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
                </select>
              </label>
            ))}
          </fieldset>
          {edita && <div className="md:col-span-2"><Botao>Guardar alinhamento</Botao></div>}
        </form>
      </Cartao>
    </div>
  );
}
