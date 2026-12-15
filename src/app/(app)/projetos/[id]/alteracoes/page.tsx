import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { euros } from "@/lib/dominio";
import { AreaTexto, Botao, Campo, Cartao, Entrada, Etiqueta, Tabela, dataHoraPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { criarChangeRequest, decidirChangeRequest } from "@/app/acoes/planeamento";

const EST = { registado: ["Registado", "azul"], em_analise: ["Em análise", "ambar"], aprovado: ["Aprovado", "verde"], rejeitado: ["Rejeitado", "vermelho"] } as const;

export default async function Alteracoes({ params, searchParams }: PageProps<"/projetos/[id]/alteracoes">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const lista = await db.select({ cr: schema.changeRequests, decisor: schema.utilizadores.nome }).from(schema.changeRequests)
    .leftJoin(schema.utilizadores, eq(schema.changeRequests.decididoPor, schema.utilizadores.id))
    .where(eq(schema.changeRequests.projetoId, id)).orderBy(desc(schema.changeRequests.numero));
  const edita = c.pode("editar_projeto");
  const decide = c.papeisAprovacao.length > 0;
  const verCusto = c.pode("ver_orcamento");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Pedidos de alteração (change requests)">
        <Tabela cabecalho={["CR", "Descrição", "Impacto âmbito", "Prazo", "Custo", "Estado", ""]} vazio={lista.length === 0}>
          {lista.map(({ cr, decisor }) => {
            const e = EST[cr.estado as keyof typeof EST];
            const aberto = cr.estado === "registado" || cr.estado === "em_analise";
            return (
              <tr key={cr.id} className="align-top">
                <td className="px-2 py-1.5 font-mono text-xs">CR-{cr.numero}</td>
                <td className="px-2 py-1.5">{cr.descricao}{cr.justificacao && <span className="block text-xs text-slate-500">{cr.justificacao}</span>}</td>
                <td className="px-2 py-1.5 text-xs">{cr.impactoAmbito ?? "—"}</td>
                <td className="px-2 py-1.5">{cr.impactoDias ? `${cr.impactoDias > 0 ? "+" : ""}${cr.impactoDias} d` : "—"}</td>
                <td className="px-2 py-1.5">{verCusto ? (Number(cr.impactoCusto) ? euros(cr.impactoCusto) : "—") : "Confidencial"}</td>
                <td className="px-2 py-1.5"><Etiqueta cor={e[1]}>{e[0]}</Etiqueta>{decisor && <span className="block text-xs text-slate-500">{decisor} · {dataHoraPT(cr.decididoEm)}</span>}</td>
                <td className="px-2 py-1.5">
                  {aberto && (
                    <form action={decidirChangeRequest} className="flex gap-1">
                      <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={cr.id} />
                      {edita && cr.estado === "registado" && <Botao variante="fantasma" className="text-xs" name="acao" value="analisar">Analisar</Botao>}
                      {decide && <Botao variante="fantasma" className="text-xs text-emerald-700" name="acao" value="aprovado">Aprovar</Botao>}
                      {decide && <Botao variante="fantasma" className="text-xs text-red-700" name="acao" value="rejeitado">Rejeitar</Botao>}
                    </form>
                  )}
                </td>
              </tr>
            );
          })}
        </Tabela>
        <p className="mt-2 text-xs text-slate-500">Decisão pelo PMO ou pelo Sponsor. Ao aprovar, o impacto em dias atualiza o fim previsto do projeto; reveja a WBS e guarde nova baseline se necessário.</p>
      </Cartao>
      {edita && (
        <Cartao titulo="Novo change request">
          <form action={criarChangeRequest} className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Descrição"><Entrada name="descricao" required /></Campo>
            <Campo rotulo="Justificação"><Entrada name="justificacao" /></Campo>
            <div className="md:col-span-2"><Campo rotulo="Impacto no âmbito"><AreaTexto name="impactoAmbito" rows={2} /></Campo></div>
            <Campo rotulo="Impacto no prazo (dias)"><Entrada name="impactoDias" type="number" defaultValue={0} /></Campo>
            <Campo rotulo="Impacto no custo (EUR)"><Entrada name="impactoCusto" inputMode="decimal" defaultValue="0" /></Campo>
            <div><Botao>Registar</Botao></div>
          </form>
        </Cartao>
      )}
    </div>
  );
}
