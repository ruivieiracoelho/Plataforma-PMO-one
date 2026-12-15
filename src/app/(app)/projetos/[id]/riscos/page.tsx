import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { severidade, nivelSeveridade } from "@/lib/dominio";
import { AreaTexto, Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Tabela } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarRisco, atualizarRisco } from "@/app/acoes/projeto";

const ESC = [1, 2, 3, 4, 5];
const COR = { alta: "vermelho", media: "ambar", baixa: "verde" } as const;

export default async function Riscos({ params, searchParams }: PageProps<"/projetos/[id]/riscos">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const lista = await db.select().from(schema.riscos).where(eq(schema.riscos.projetoId, id))
    .orderBy(sql`${schema.riscos.estado} = 'fechado'`, desc(sql`${schema.riscos.probabilidade} * ${schema.riscos.impacto}`));
  const edita = c.pode("editar_projeto");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Registo de riscos">
        <Tabela cabecalho={["Risco", "Mitigação", "Responsável", "P × I", "Severidade", edita ? "Atualizar" : "Estado"]} vazio={lista.length === 0}>
          {lista.map((r) => {
            const s = severidade(r.probabilidade, r.impacto);
            return (
              <tr key={r.id} className={r.estado === "fechado" ? "opacity-50" : ""}>
                <td className="px-2 py-1.5">{r.descricao}</td>
                <td className="px-2 py-1.5 text-slate-600">{r.mitigacao ?? "—"}</td>
                <td className="px-2 py-1.5">{r.responsavel ?? "—"}</td>
                <td className="px-2 py-1.5">{r.probabilidade} × {r.impacto}</td>
                <td className="px-2 py-1.5"><Etiqueta cor={COR[nivelSeveridade(s)]}>{s}</Etiqueta></td>
                <td className="px-2 py-1.5">
                  {edita ? (
                    <form action={atualizarRisco} className="flex gap-1">
                      <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={r.id} />
                      <select name="probabilidade" defaultValue={r.probabilidade} aria-label="Probabilidade" className="rounded border border-slate-300 text-xs">{ESC.map((n) => <option key={n}>{n}</option>)}</select>
                      <select name="impacto" defaultValue={r.impacto} aria-label="Impacto" className="rounded border border-slate-300 text-xs">{ESC.map((n) => <option key={n}>{n}</option>)}</select>
                      <select name="estado" defaultValue={r.estado} aria-label="Estado" className="rounded border border-slate-300 text-xs"><option value="aberto">Aberto</option><option value="em_curso">Em mitigação</option><option value="fechado">Fechado</option></select>
                      <Botao variante="fantasma" className="text-xs">OK</Botao>
                    </form>
                  ) : r.estado}
                </td>
              </tr>
            );
          })}
        </Tabela>
        <p className="mt-2 text-xs text-slate-500">Severidade = probabilidade × impacto (1 a 25). Alta ≥ 15, média ≥ 8.</p>
      </Cartao>
      {edita && (
        <Cartao titulo="Novo risco">
          <form action={adicionarRisco} className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <div className="sm:col-span-2"><Campo rotulo="Descrição"><AreaTexto name="descricao" rows={2} required /></Campo></div>
            <div className="sm:col-span-2"><Campo rotulo="Mitigação"><AreaTexto name="mitigacao" rows={2} /></Campo></div>
            <Campo rotulo="Probabilidade (1–5)"><Selecao name="probabilidade" defaultValue="3">{ESC.map((n) => <option key={n}>{n}</option>)}</Selecao></Campo>
            <Campo rotulo="Impacto (1–5)"><Selecao name="impacto" defaultValue="3">{ESC.map((n) => <option key={n}>{n}</option>)}</Selecao></Campo>
            <Campo rotulo="Responsável"><Entrada name="responsavel" /></Campo>
            <Botao>Registar risco</Botao>
          </form>
        </Cartao>
      )}
    </div>
  );
}
