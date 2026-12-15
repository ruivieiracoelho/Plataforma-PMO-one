import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { AreaTexto, Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Titulo, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { submeterPedido, triarPedido } from "@/app/acoes/planeamento";

const ESTADO = { submetido: ["Submetido", "azul"], em_triagem: ["Em triagem", "ambar"], aceite: ["Aceite", "verde"], rejeitado: ["Rejeitado", "vermelho"] } as const;

export default async function Intake({ searchParams }: PageProps<"/intake">) {
  const u = await exigirUtilizador();
  const pmo = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  const base = db.select({ p: schema.pedidosIntake, req: schema.utilizadores.nome, codigo: schema.projetos.codigo }).from(schema.pedidosIntake)
    .innerJoin(schema.utilizadores, eq(schema.pedidosIntake.requerenteId, schema.utilizadores.id))
    .leftJoin(schema.projetos, eq(schema.pedidosIntake.projetoId, schema.projetos.id));
  const lista = await (pmo ? base : base.where(eq(schema.pedidosIntake.requerenteId, u.id))).orderBy(desc(schema.pedidosIntake.criadoEm));
  const [portfolios, utilizadores] = await Promise.all([
    db.select().from(schema.portfolios).orderBy(asc(schema.portfolios.nome)),
    db.select({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.utilizadores).where(eq(schema.utilizadores.ativo, true)).orderBy(asc(schema.utilizadores.nome)),
  ]);
  return (
    <div className="space-y-4">
      <Titulo sub={pmo ? "Todos os pedidos. A triagem é feita pelo PMO; aceitar cria o projeto em START com o Charter pré-preenchido." : "Os seus pedidos de projeto."}>Pedidos de projeto (intake)</Titulo>
      <Mensagens searchParams={searchParams} />
      {u.papelGlobal !== "leitor" && (
        <Cartao titulo="Novo pedido">
          <form action={submeterPedido} className="grid gap-3 md:grid-cols-2">
            <div className="md:col-span-2"><Campo rotulo="Título"><Entrada name="titulo" required /></Campo></div>
            <Campo rotulo="Problema / situação atual"><AreaTexto name="problema" required rows={3} /></Campo>
            <Campo rotulo="Objetivo pretendido"><AreaTexto name="objetivo" required rows={3} /></Campo>
            <Campo rotulo="Área de negócio"><Entrada name="area" /></Campo>
            <Campo rotulo="Urgência (1 baixa a 5 crítica)"><Selecao name="urgencia" defaultValue="3">{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</Selecao></Campo>
            <div><Botao>Submeter pedido</Botao></div>
          </form>
        </Cartao>
      )}
      <div className="space-y-3">
        {lista.map(({ p, req, codigo }) => (
          <Cartao key={p.id} titulo={<span className="flex items-center gap-2">{p.titulo} <Etiqueta cor={ESTADO[p.estado][1]}>{ESTADO[p.estado][0]}</Etiqueta></span>}
            acoes={p.projetoId && <Link href={`/projetos/${p.projetoId}`} className="font-mono text-sm hover:underline">{codigo} →</Link>}>
            <p className="text-xs text-slate-500">{req} · {dataPT(p.criadoEm)} · {p.area ?? "sem área"} · urgência {p.urgencia}</p>
            <div className="mt-2 grid gap-3 text-sm md:grid-cols-2">
              <div><p className="font-medium">Problema</p><p className="whitespace-pre-wrap text-slate-600">{p.problema}</p></div>
              <div><p className="font-medium">Objetivo</p><p className="whitespace-pre-wrap text-slate-600">{p.objetivo}</p></div>
            </div>
            {p.notaTriagem && <p className="mt-2 text-sm"><span className="font-medium">Nota do PMO:</span> {p.notaTriagem}</p>}
            {pmo && (p.estado === "submetido" || p.estado === "em_triagem") && (
              <form action={triarPedido} className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                <input type="hidden" name="id" value={p.id} />
                <Campo rotulo="Decisão"><Selecao name="decisao" className="w-44"><option value="aceitar">Aceitar e criar projeto</option><option value="triagem">Marcar em triagem</option><option value="rejeitar">Rejeitar</option></Selecao></Campo>
                <Campo rotulo="Portfolio (se aceitar)"><Selecao name="portfolioId" className="w-52">{portfolios.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecao></Campo>
                <Campo rotulo="Gestor (se aceitar)"><Selecao name="gestorId" className="w-48" defaultValue=""><option value="">—</option>{utilizadores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecao></Campo>
                <Campo rotulo="Nota"><Entrada name="nota" className="w-64" /></Campo>
                <Botao>Registar</Botao>
              </form>
            )}
          </Cartao>
        ))}
        {lista.length === 0 && <p className="text-sm text-slate-500">Sem pedidos.</p>}
      </div>
    </div>
  );
}
