import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Tabela, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarAtividade, atualizarAtividade } from "@/app/acoes/capacidade";

const SECOES = [
  { tipo: "levantamento", titulo: "Sessões de levantamento", subtipos: ["Workshop", "Entrevista", "Inquérito", "Observação", "Análise documental"], part: "Participantes", res: "Conclusões" },
  { tipo: "reuniao", titulo: "Plano de reuniões", subtipos: ["Kick-off", "Steering", "Acompanhamento", "Técnica", "Fecho"], part: "Participantes", res: "Ata / decisões" },
  { tipo: "teste", titulo: "Testes de aceitação", subtipos: ["Funcional", "Integração", "Regressão", "Performance", "UAT"], part: "Key users", res: "Resultado" },
  { tipo: "formacao", titulo: "Plano de formação", subtipos: ["Presencial", "Online", "Manual", "Vídeo"], part: "Público-alvo", res: "Avaliação" },
  { tipo: "hypercare", titulo: "Hypercare: período e incidências", subtipos: ["Período", "Incidência"], part: "Reportado por", res: "Resolução" },
] as const;
const ESTADOS = { planeado: ["Planeado", "slate"], em_curso: ["Em curso", "azul"], concluido: ["Concluído", "verde"], falhado: ["Falhado", "vermelho"] } as const;

export default async function Operacao({ params, searchParams }: PageProps<"/projetos/[id]/operacao">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const todas = await db.select().from(schema.atividades).where(eq(schema.atividades.projetoId, id)).orderBy(asc(schema.atividades.data), asc(schema.atividades.criadoEm));
  const edita = c.pode("editar_projeto");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      {SECOES.map((s) => {
        const itens = todas.filter((a) => a.tipo === s.tipo);
        const feitos = itens.filter((a) => a.estado === "concluido").length;
        return (
          <Cartao key={s.tipo} titulo={<>{s.titulo} {itens.length > 0 && <span className="text-sm font-normal text-slate-500">· {feitos}/{itens.length} concluídos</span>}</>}>
            <Tabela cabecalho={["Tipo", "Título", "Data", s.part, "Responsável", "Estado", s.res]} vazio={itens.length === 0}>
              {itens.map((a) => (
                <tr key={a.id}>
                  <td className="px-2 py-1.5 text-xs">{a.subtipo ?? "—"}</td>
                  <td className="px-2 py-1.5">{a.titulo}</td>
                  <td className="px-2 py-1.5 whitespace-nowrap">{a.data ? dataPT(a.data) : "—"}{a.dataFim && ` a ${dataPT(a.dataFim)}`}</td>
                  <td className="px-2 py-1.5 text-xs">{a.participantes ?? "—"}</td>
                  <td className="px-2 py-1.5 text-xs">{a.responsavel ?? "—"}</td>
                  {edita ? (
                    <td className="px-2 py-1.5" colSpan={2}>
                      <form action={atualizarAtividade} className="flex flex-wrap gap-1">
                        <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={a.id} />
                        <Selecao name="estado" defaultValue={a.estado} className="w-32">{Object.entries(ESTADOS).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</Selecao>
                        <Entrada name="resultado" defaultValue={a.resultado ?? ""} className="w-56" />
                        <Botao variante="secundario">Guardar</Botao>
                        <Botao name="eliminar" value="1" variante="fantasma">Eliminar</Botao>
                      </form>
                    </td>
                  ) : (
                    <><td className="px-2 py-1.5"><Etiqueta cor={ESTADOS[a.estado][1]}>{ESTADOS[a.estado][0]}</Etiqueta></td><td className="px-2 py-1.5 text-xs">{a.resultado ?? "—"}</td></>
                  )}
                </tr>
              ))}
            </Tabela>
            {edita && (
              <form action={adicionarAtividade} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-7 sm:items-end">
                <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="tipo" value={s.tipo} />
                <Campo rotulo="Tipo"><Selecao name="subtipo">{s.subtipos.map((x) => <option key={x}>{x}</option>)}</Selecao></Campo>
                <div className="sm:col-span-2"><Campo rotulo="Título"><Entrada name="titulo" required /></Campo></div>
                <Campo rotulo="Data"><Entrada type="date" name="data" /></Campo>
                <Campo rotulo="Até"><Entrada type="date" name="dataFim" /></Campo>
                <Campo rotulo={s.part}><Entrada name="participantes" /></Campo>
                <Campo rotulo="Responsável"><Entrada name="responsavel" /></Campo>
                <div><Botao>Adicionar</Botao></div>
              </form>
            )}
          </Cartao>
        );
      })}
    </div>
  );
}
