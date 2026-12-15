import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Tabela, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarRegisto, alterarEstadoRegisto } from "@/app/acoes/projeto";

const TIPO = { issue: "Issue", decisao: "Decisão", acao: "Ação" } as const;
const ESTADO = { aberto: "Aberto", em_curso: "Em curso", fechado: "Fechado" } as const;

export default async function Registos({ params, searchParams }: PageProps<"/projetos/[id]/registos">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const hoje = new Date().toISOString().slice(0, 10);
  const lista = await db.select({ r: schema.registos, resp: schema.utilizadores.nome }).from(schema.registos)
    .leftJoin(schema.utilizadores, eq(schema.registos.responsavelId, schema.utilizadores.id))
    .where(eq(schema.registos.projetoId, id))
    .orderBy(sql`${schema.registos.estado} = 'fechado'`, asc(schema.registos.dataLimite));
  const equipa = await db.selectDistinct({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.membrosProjeto)
    .innerJoin(schema.utilizadores, eq(schema.membrosProjeto.utilizadorId, schema.utilizadores.id)).where(eq(schema.membrosProjeto.projetoId, id));
  const edita = c.pode("editar_projeto");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Issues, decisões e ações">
        <Tabela cabecalho={["Tipo", "Descrição", "Responsável", "Data limite", "Estado"]} vazio={lista.length === 0}>
          {lista.map(({ r, resp }) => {
            const vencida = r.tipo === "acao" && r.estado !== "fechado" && r.dataLimite && r.dataLimite < hoje;
            const podeMudar = edita || (r.tipo === "acao" && r.responsavelId === c.u.id && c.u.papelGlobal !== "leitor");
            return (
              <tr key={r.id} className={r.estado === "fechado" ? "opacity-50" : ""}>
                <td className="px-2 py-1.5"><Etiqueta cor={r.tipo === "issue" ? "vermelho" : r.tipo === "decisao" ? "azul" : "slate"}>{TIPO[r.tipo]}</Etiqueta></td>
                <td className="px-2 py-1.5">{r.descricao}</td>
                <td className="px-2 py-1.5">{resp ?? "—"}</td>
                <td className="px-2 py-1.5">{dataPT(r.dataLimite)} {vencida && <Etiqueta cor="vermelho">Vencida</Etiqueta>}</td>
                <td className="px-2 py-1.5">
                  {podeMudar && r.tipo !== "decisao" ? (
                    <form action={alterarEstadoRegisto} className="flex gap-1">
                      <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={r.id} />
                      <select name="estado" defaultValue={r.estado} aria-label="Estado" className="rounded border border-slate-300 text-xs">{Object.entries(ESTADO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      <Botao variante="fantasma" className="text-xs">OK</Botao>
                    </form>
                  ) : ESTADO[r.estado]}
                </td>
              </tr>
            );
          })}
        </Tabela>
      </Cartao>
      {edita && (
        <Cartao titulo="Novo registo">
          <form action={adicionarRegisto} className="grid gap-3 sm:grid-cols-6 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Tipo"><Selecao name="tipo" defaultValue="acao">{Object.entries(TIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Selecao></Campo>
            <div className="sm:col-span-2"><Campo rotulo="Descrição"><Entrada name="descricao" required /></Campo></div>
            <Campo rotulo="Responsável"><Selecao name="responsavelId" defaultValue=""><option value="">—</option>{equipa.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="Data limite"><Entrada type="date" name="dataLimite" /></Campo>
            <Botao>Adicionar</Botao>
          </form>
          <p className="mt-2 text-xs text-slate-500">O responsável tem de pertencer à equipa do projeto. As decisões ficam registadas como fechadas.</p>
        </Cartao>
      )}
    </div>
  );
}
