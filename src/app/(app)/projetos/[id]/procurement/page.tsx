import Link from "next/link";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { avaliarFornecedor, euros, NOMES_RESPOSTA, type RespostaRfp } from "@/lib/dominio";
import { AreaTexto, Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Tabela, dataPT, cx } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarFornecedor, adicionarRequisitoRfp, atualizarFornecedor, criarProcurement, decidirProcurement, guardarRespostas } from "@/app/acoes/procurement";

const ESTADOS = { preparacao: "Em preparação", rfp_enviado: "RFP enviado", avaliacao: "Em avaliação", decidido: "Decidido", cancelado: "Cancelado" } as const;
const COR_RESP: Record<RespostaRfp, string> = { ootb: "bg-emerald-100", configuracao: "bg-emerald-50", customizacao: "bg-amber-50", terceiros: "bg-sky-50", nao_cumpre: "bg-red-100" };

export default async function Procurement({ params, searchParams }: PageProps<"/projetos/[id]/procurement">) {
  const { id } = await params;
  const sp = await searchParams;
  const c = await contextoProjetoPagina(id);
  const edita = c.pode("editar_projeto"), verValor = c.pode("ver_orcamento");
  const procs = await db.select().from(schema.procurements).where(eq(schema.procurements.projetoId, id)).orderBy(desc(schema.procurements.criadoEm));
  const sel = procs.find((p) => p.id === sp.p) ?? procs[0];
  const [forns, reqs] = sel ? await Promise.all([
    db.select().from(schema.procFornecedores).where(eq(schema.procFornecedores.procurementId, sel.id)).orderBy(asc(schema.procFornecedores.criadoEm)),
    db.select().from(schema.procRequisitos).where(eq(schema.procRequisitos.procurementId, sel.id)).orderBy(asc(schema.procRequisitos.numero)),
  ]) : [[], []];
  const resp = reqs.length ? await db.select().from(schema.procRespostas).where(inArray(schema.procRespostas.requisitoId, reqs.map((r) => r.id))) : [];
  const de = (fid: string) => new Map(resp.filter((x) => x.fornecedorId === fid).map((x) => [x.requisitoId, x.resposta]));
  const aval = forns.map((f) => ({ f, a: avaliarFornecedor(reqs, de(f.id)) }));
  const melhor = aval.filter((x) => x.a.mandFalhados === 0).sort((a, b) => b.a.score - a.a.score)[0];
  const h = { projetoId: id, procurementId: sel?.id ?? "" };
  const ocultos = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Processos de procurement">
        <div className="flex flex-wrap gap-2">
          {procs.map((p) => (
            <Link key={p.id} href={`/projetos/${id}/procurement?p=${p.id}`} className={cx("rounded-md border px-3 py-1.5 text-sm", p.id === sel?.id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white")}>
              {p.titulo} · {ESTADOS[p.estado]}
            </Link>
          ))}
          {procs.length === 0 && <p className="text-sm text-slate-500">Sem processos. Crie um quando o projeto precisar de comprar a um fornecedor.</p>}
        </div>
        {edita && (
          <form action={criarProcurement} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <div className="sm:col-span-2"><Campo rotulo="Novo processo"><Entrada name="titulo" required placeholder="ex.: Integrador SAP" /></Campo></div>
            <Campo rotulo="Prazo para respostas"><Entrada type="date" name="prazoRespostas" /></Campo>
            <div><Botao>Criar</Botao></div>
          </form>
        )}
      </Cartao>
      {sel && (<>
        <Cartao titulo={<>{sel.titulo} <span className="text-sm font-normal text-slate-500">· {ESTADOS[sel.estado]}{sel.prazoRespostas && ` · respostas até ${dataPT(sel.prazoRespostas)}`}</span></>}>
          <h3 className="mb-1 text-sm font-semibold">Comparativo</h3>
          <Tabela cabecalho={["Fornecedor", "% resposta", "% cobertura", "Mandatórios falhados", "Score", ...(verValor ? ["Proposta"] : []), ""]} vazio={forns.length === 0}>
            {aval.map(({ f, a }) => (
              <tr key={f.id} className={cx(sel.fornecedorEscolhidoId === f.id && "bg-emerald-50")}>
                <td className="px-2 py-1.5 font-medium">{f.nome}{f.contacto && <div className="text-xs font-normal text-slate-500">{f.contacto}</div>}</td>
                <td className="px-2 py-1.5">{a.pctResposta}%</td><td className="px-2 py-1.5">{a.pctCobertura}%</td>
                <td className="px-2 py-1.5">{a.mandFalhados > 0 ? <Etiqueta cor="vermelho">{a.mandFalhados}</Etiqueta> : "0"}</td>
                <td className="px-2 py-1.5 font-semibold">{a.score}{melhor?.f.id === f.id && <Etiqueta cor="verde">melhor</Etiqueta>}</td>
                {verValor && <td className="px-2 py-1.5">
                  {edita ? (
                    <form action={atualizarFornecedor} className="flex gap-1">{ocultos({ ...h, id: f.id })}
                      <Entrada name="valorProposta" type="number" step="0.01" defaultValue={f.valorProposta ?? ""} className="w-32" /><Botao variante="secundario">OK</Botao>
                    </form>
                  ) : euros(f.valorProposta)}
                </td>}
                <td className="px-2 py-1.5">{edita && <form action={atualizarFornecedor}>{ocultos({ ...h, id: f.id, eliminar: "1" })}<Botao variante="fantasma">Remover</Botao></form>}</td>
              </tr>
            ))}
          </Tabela>
          <p className="mt-1 text-xs text-slate-500">Score: OOTB 3, Configuração 2, Customização 1, 3rd party 1, Não cumpre 0; mandatórios valem a dobrar. Requisito sem resposta conta como não respondido.</p>
          {edita && (
            <form action={adicionarFornecedor} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4 sm:items-end">{ocultos(h)}
              <Campo rotulo="Fornecedor candidato"><Entrada name="nome" required /></Campo>
              <Campo rotulo="Contacto"><Entrada name="contacto" /></Campo>
              {verValor && <Campo rotulo="Valor da proposta (EUR)"><Entrada name="valorProposta" type="number" step="0.01" /></Campo>}
              <div><Botao>Adicionar fornecedor</Botao></div>
            </form>
          )}
        </Cartao>
        <Cartao titulo={`Requisitos do RFP e respostas (${reqs.length})`} acoes={edita && <form action={adicionarRequisitoRfp}>{ocultos({ ...h, importar: "1" })}<Botao variante="secundario">Importar do DRN</Botao></form>}>
          <form action={guardarRespostas}>{ocultos(h)}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <tr><th className="px-2 py-1">#</th><th>Requisito</th><th>Tipo</th>{forns.map((f) => <th key={f.id} className="px-1">{f.nome}</th>)}</tr>
                </thead>
                <tbody>
                  {reqs.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100">
                      <td className="px-2 py-1.5 font-mono text-xs">{r.numero}</td><td className="py-1.5 pr-2">{r.descricao}</td>
                      <td className="pr-2 text-xs">{r.mandatorio ? <b>Mandatório</b> : "Nice-to-have"}</td>
                      {forns.map((f) => {
                        const v = de(f.id).get(r.id);
                        return (
                          <td key={f.id} className={cx("px-1 py-1", v && COR_RESP[v])}>
                            {edita ? (
                              <Selecao name={`r_${r.id}_${f.id}`} defaultValue={v ?? ""} className="w-36">
                                <option value="">—</option>{(Object.keys(NOMES_RESPOSTA) as RespostaRfp[]).map((k) => <option key={k} value={k}>{NOMES_RESPOSTA[k]}</option>)}
                              </Selecao>
                            ) : v ? NOMES_RESPOSTA[v] : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {edita && reqs.length > 0 && forns.length > 0 && <div className="mt-3"><Botao>Guardar respostas</Botao></div>}
          </form>
          {edita && (
            <form action={adicionarRequisitoRfp} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4 sm:items-end">{ocultos(h)}
              <div className="sm:col-span-2"><Campo rotulo="Novo requisito"><Entrada name="descricao" required /></Campo></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="mandatorio" value="1" defaultChecked /> Mandatório</label>
              <div><Botao>Adicionar</Botao></div>
            </form>
          )}
        </Cartao>
        <Cartao titulo="Estado e decisão">
          {edita ? (
            <form action={decidirProcurement} className="grid gap-2 sm:grid-cols-3 sm:items-end">{ocultos(h)}
              <Campo rotulo="Estado"><Selecao name="estado" defaultValue={sel.estado}>{Object.entries(ESTADOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</Selecao></Campo>
              <Campo rotulo="Fornecedor escolhido"><Selecao name="fornecedorEscolhidoId" defaultValue={sel.fornecedorEscolhidoId ?? ""}><option value="">—</option>{forns.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</Selecao></Campo>
              <div className="sm:col-span-3"><Campo rotulo="Justificação"><AreaTexto name="justificacao" rows={3} defaultValue={sel.justificacao ?? ""} /></Campo></div>
              <div><Botao>Guardar</Botao></div>
            </form>
          ) : <p className="text-sm">{ESTADOS[sel.estado]}{sel.justificacao && ` · ${sel.justificacao}`}</p>}
        </Cartao>
      </>)}
    </div>
  );
}
