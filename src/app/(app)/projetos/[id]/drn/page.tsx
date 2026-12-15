import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { AreaTexto, Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Tabela } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarRequisito, alterarEstadoRequisito, guardarDrn } from "@/app/acoes/planeamento";
import { nomeDocumento } from "@/lib/dominio";

const CAMPOS = [
  ["visaoGlobal", "Visão global (AS IS / TO BE, processos)", 5],
  ["inclusoes", "Âmbito: inclusões", 4], ["exclusoes", "Âmbito: exclusões", 4],
  ["pressupostos", "Pressupostos", 3], ["preRequisitos", "Pré-requisitos", 3], ["condicionantes", "Condicionantes", 3],
  ["impactosPositivos", "Impactos positivos", 3], ["impactosNegativos", "Impactos negativos", 3],
] as const;

export default async function Drn({ params, searchParams }: PageProps<"/projetos/[id]/drn">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const [[drn], reqs] = await Promise.all([
    db.select().from(schema.drns).where(eq(schema.drns.projetoId, id)),
    db.select().from(schema.requisitos).where(eq(schema.requisitos.projetoId, id)).orderBy(asc(schema.requisitos.numero)),
  ]);
  const edita = c.pode("editar_projeto");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <p className="text-xs text-slate-500">Documento de Requisitos de Negócio · nome de referência: <span className="font-mono">{nomeDocumento(c.projeto.codigo, c.projeto.nome, "DRN", "docx")}</span></p>
      <Cartao titulo="Documento de Requisitos de Negócio (DRN)">
        <form action={guardarDrn} className="space-y-3">
          <input type="hidden" name="projetoId" value={id} />
          <fieldset disabled={!edita} className="grid gap-3 md:grid-cols-2">
            {CAMPOS.map(([k, n, r]) => (
              <div key={k} className={k === "visaoGlobal" ? "md:col-span-2" : ""}>
                <Campo rotulo={n}><AreaTexto name={k} rows={r} defaultValue={drn?.[k] ?? ""} /></Campo>
              </div>
            ))}
          </fieldset>
          {edita && <Botao>Guardar DRN</Botao>}
        </form>
      </Cartao>
      <Cartao titulo={`Requisitos (${reqs.length})`}>
        <Tabela cabecalho={["ID", "Requisito", "Tipo", "Prioridade", "Origem", "Estado"]} vazio={reqs.length === 0}>
          {reqs.map((r) => (
            <tr key={r.id}>
              <td className="px-2 py-1.5 font-mono text-xs">REQ-{String(r.numero).padStart(3, "0")}</td>
              <td className="px-2 py-1.5">{r.descricao}</td>
              <td className="px-2 py-1.5 text-xs">{r.tipo.replace("_", " ")}</td>
              <td className="px-2 py-1.5"><Etiqueta cor={r.prioridade === "mandatorio" ? "vermelho" : "slate"}>{r.prioridade === "mandatorio" ? "Mandatório" : "Nice-to-have"}</Etiqueta></td>
              <td className="px-2 py-1.5 text-xs">{r.origem ?? "—"}</td>
              <td className="px-2 py-1.5">{edita ? (
                <form action={alterarEstadoRequisito} className="flex gap-1">
                  <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={r.id} />
                  <select name="estado" defaultValue={r.estado} aria-label="Estado" className="rounded border border-slate-300 text-xs"><option value="proposto">Proposto</option><option value="aprovado">Aprovado</option><option value="rejeitado">Rejeitado</option></select>
                  <Botao variante="fantasma" className="text-xs">OK</Botao>
                </form>) : r.estado}</td>
            </tr>
          ))}
        </Tabela>
        {edita && (
          <form action={adicionarRequisito} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-6 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <div className="sm:col-span-2"><Campo rotulo="Requisito"><Entrada name="descricao" required /></Campo></div>
            <Campo rotulo="Tipo"><Selecao name="tipo"><option value="funcional">Funcional</option><option value="nao_funcional">Não funcional</option><option value="negocio">Negócio</option><option value="tecnico">Técnico</option></Selecao></Campo>
            <Campo rotulo="Prioridade"><Selecao name="prioridade"><option value="mandatorio">Mandatório</option><option value="nice_to_have">Nice-to-have</option></Selecao></Campo>
            <Campo rotulo="Origem"><Selecao name="origem" defaultValue=""><option value="">—</option>{["Workshop", "Brainstorming", "Inquérito", "Entrevista", "Observação", "Análise documental"].map((o) => <option key={o}>{o}</option>)}</Selecao></Campo>
            <Botao>Adicionar</Botao>
          </form>
        )}
      </Cartao>
    </div>
  );
}
