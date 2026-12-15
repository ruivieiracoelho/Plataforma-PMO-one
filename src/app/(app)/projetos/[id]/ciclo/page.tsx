import { asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina, estadoChecklist } from "@/lib/servico";
import { FASES, NOMES_GATE, DESCRICAO_FASE, COR_FASE } from "@/lib/dominio";
import { AreaTexto, Botao, Cartao, Entrada, Etiqueta, Selecao, Tabela, dataPT, dataHoraPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { atualizarDatasFases, decidirGate, marcarItemChecklist, pedirGate } from "@/app/acoes/projeto";

const NOME_ESTADO_GATE = { nao_iniciado: "Não iniciado", pendente: "Pendente", aprovado: "Aprovado", aprovado_condicoes: "Aprovado com condições", rejeitado: "Rejeitado" } as const;
const COR_ESTADO_GATE = { nao_iniciado: "slate", pendente: "ambar", aprovado: "verde", aprovado_condicoes: "verde", rejeitado: "vermelho" } as const;
const NOME_DECISAO = { aprovado: "Aprovado", aprovado_condicoes: "Aprovado com condições", rejeitado: "Rejeitado" } as const;

export default async function Ciclo({ params, searchParams }: PageProps<"/projetos/[id]/ciclo">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const p = c.projeto;
  const fases = await db.select().from(schema.fases).where(eq(schema.fases.projetoId, id)).orderBy(asc(schema.fases.ordem));
  const gates = await db.select().from(schema.gates).where(inArray(schema.gates.faseId, fases.map((f) => f.id)));
  const decisoes = await db.select({ d: schema.decisoesGate, nome: schema.utilizadores.nome }).from(schema.decisoesGate)
    .innerJoin(schema.utilizadores, eq(schema.decisoesGate.aprovadorId, schema.utilizadores.id))
    .where(inArray(schema.decisoesGate.gateId, gates.map((g) => g.id))).orderBy(desc(schema.decisoesGate.data));
  const faseAtual = fases.find((f) => f.tipo === p.faseAtual)!;
  const gateAtual = gates.find((g) => g.faseId === faseAtual.id)!;
  const checklist = await estadoChecklist(faseAtual.id, id);
  const falta = checklist.filter((i) => i.obrigatorio && !i.completo);
  const edita = c.pode("editar_projeto");
  const decididosRonda = new Set(decisoes.filter((x) => x.d.gateId === gateAtual.id && x.d.ronda === gateAtual.ronda).map((x) => x.d.papel));
  const papeisPorDecidir = c.papeisAprovacao.filter((pp) => gateAtual.aprovadoresPapeis.includes(pp) && !decididosRonda.has(pp));
  const terminado = p.estado === "encerrado" || p.estado === "cancelado";

  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      {/* Linha das fases */}
      <ol className="grid grid-cols-5 gap-1">
        {FASES.map((t) => {
          const f = fases.find((x) => x.tipo === t)!;
          const g = gates.find((x) => x.faseId === f.id)!;
          const atual = t === p.faseAtual && !terminado;
          return (
            <li key={t} className={`rounded-md border p-2 text-xs ${atual ? "border-slate-900 ring-2 ring-slate-900" : "border-slate-200"} bg-white`}>
              <div className="mb-1 h-1.5 rounded" style={{ background: COR_FASE[t], opacity: f.fimReal || atual ? 1 : 0.35 }} />
              <p className="font-semibold">{t}</p>
              <p className="text-slate-500">{DESCRICAO_FASE[t]}</p>
              <p className="mt-1"><Etiqueta cor={COR_ESTADO_GATE[g.estado]}>{NOME_ESTADO_GATE[g.estado]}</Etiqueta></p>
            </li>
          );
        })}
      </ol>

      {!terminado && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Cartao titulo={`Checklist · ${p.faseAtual}`}>
            <ul className="space-y-2 text-sm">
              {checklist.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-2">
                  <span className="flex items-start gap-2">
                    <span aria-hidden className={i.completo ? "text-emerald-600" : "text-slate-400"}>{i.completo ? "✔" : "○"}</span>
                    <span>
                      {i.descricao} {!i.obrigatorio && <span className="text-xs text-slate-400">(opcional)</span>}
                      {i.automatico && <span className="block text-xs text-slate-500">Verificação automática{i.detalhe ? ` · ${i.detalhe}` : ""}</span>}
                    </span>
                  </span>
                  {!i.automatico && edita && (
                    <form action={marcarItemChecklist}>
                      <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="itemId" value={i.id} />
                      <input type="hidden" name="completo" value={i.completo ? "0" : "1"} />
                      <Botao variante="fantasma" className="text-xs">{i.completo ? "Reabrir" : "Marcar completo"}</Botao>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </Cartao>

          <Cartao titulo={NOMES_GATE[p.faseAtual]}>
            <p className="text-sm">Estado: <Etiqueta cor={COR_ESTADO_GATE[gateAtual.estado]}>{NOME_ESTADO_GATE[gateAtual.estado]}</Etiqueta></p>
            <p className="mt-1 text-sm text-slate-600">Aprovadores: {gateAtual.aprovadoresPapeis.map((x) => x === "pmo" ? "PMO" : "Sponsor").join(" e ")}</p>
            {gateAtual.estado === "pendente" && (
              <p className="mt-1 text-sm text-slate-600">Já decidiram nesta ronda: {[...decididosRonda].map((x) => x === "pmo" ? "PMO" : "Sponsor").join(", ") || "ninguém"}</p>
            )}
            {(gateAtual.estado === "nao_iniciado" || gateAtual.estado === "rejeitado") && c.pode("pedir_gate") && (
              <form action={pedirGate} className="mt-3">
                <input type="hidden" name="projetoId" value={id} />
                {falta.length > 0 && <p className="mb-2 text-sm text-amber-700">Faltam {falta.length} artefacto(s) obrigatório(s) para pedir aprovação.</p>}
                <Botao disabled={falta.length > 0 || p.estado === "suspenso"}>Pedir aprovação do gate</Botao>
              </form>
            )}
            {gateAtual.estado === "pendente" && papeisPorDecidir.length > 0 && (
              <form action={decidirGate} className="mt-3 space-y-2">
                <input type="hidden" name="projetoId" value={id} />
                <div className="flex gap-2">
                  <Selecao name="papel" className="w-auto" aria-label="Decidir como">{papeisPorDecidir.map((pp) => <option key={pp} value={pp}>Decidir como {pp === "pmo" ? "PMO" : "Sponsor"}</option>)}</Selecao>
                  <Selecao name="decisao" className="w-auto" aria-label="Decisão">
                    <option value="aprovado">Aprovar</option><option value="aprovado_condicoes">Aprovar com condições</option><option value="rejeitado">Rejeitar</option>
                  </Selecao>
                </div>
                <AreaTexto name="comentario" rows={2} placeholder="Comentário (obrigatório para rejeitar ou aprovar com condições)" />
                <Botao>Registar decisão</Botao>
                <p className="text-xs text-slate-500">As decisões ficam no histórico e não podem ser alteradas.</p>
              </form>
            )}
          </Cartao>
        </div>
      )}

      <Cartao titulo="Datas das fases">
        <form action={atualizarDatasFases}>
          <input type="hidden" name="projetoId" value={id} />
          <Tabela cabecalho={["Fase", "Início previsto", "Fim previsto", "Início real", "Fim real"]}>
            {fases.map((f) => (
              <tr key={f.id}>
                <td className="px-2 py-1.5 font-medium">{f.tipo}</td>
                <td className="px-2 py-1.5"><Entrada type="date" name={`${f.tipo}_ini`} defaultValue={f.inicioPrevisto ?? ""} disabled={!edita} aria-label={`Início previsto ${f.tipo}`} /></td>
                <td className="px-2 py-1.5"><Entrada type="date" name={`${f.tipo}_fim`} defaultValue={f.fimPrevisto ?? ""} disabled={!edita} aria-label={`Fim previsto ${f.tipo}`} /></td>
                <td className="px-2 py-1.5">{dataPT(f.inicioReal)}</td>
                <td className="px-2 py-1.5">{dataPT(f.fimReal)}</td>
              </tr>
            ))}
          </Tabela>
          {edita && <Botao className="mt-3">Guardar datas previstas</Botao>}
          <p className="mt-2 text-xs text-slate-500">As datas reais são registadas automaticamente pelas decisões de gate.</p>
        </form>
      </Cartao>

      <Cartao titulo="Histórico de decisões de gate">
        <Tabela cabecalho={["Data", "Gate", "Ronda", "Papel", "Aprovador", "Decisão", "Comentário"]} vazio={decisoes.length === 0}>
          {decisoes.map(({ d, nome }) => {
            const f = fases.find((x) => x.id === gates.find((g) => g.id === d.gateId)?.faseId);
            return (
              <tr key={d.id}>
                <td className="px-2 py-1.5 text-xs">{dataHoraPT(d.data)}</td>
                <td className="px-2 py-1.5">{f?.tipo}</td>
                <td className="px-2 py-1.5">{d.ronda}</td>
                <td className="px-2 py-1.5">{d.papel === "pmo" ? "PMO" : "Sponsor"}</td>
                <td className="px-2 py-1.5">{nome}</td>
                <td className="px-2 py-1.5"><Etiqueta cor={d.decisao === "rejeitado" ? "vermelho" : "verde"}>{NOME_DECISAO[d.decisao]}</Etiqueta></td>
                <td className="px-2 py-1.5 text-slate-600">{d.comentario}</td>
              </tr>
            );
          })}
        </Tabela>
      </Cartao>
    </div>
  );
}
