import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { Botao, Campo, Cartao, Entrada, Selecao, Titulo } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { criarPortfolio, criarPrograma } from "@/app/acoes/portfolio";
import Link from "next/link";

export default async function PaginaPortfolios({ searchParams }: PageProps<"/portfolios">) {
  const u = await exigirUtilizador();
  const gere = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  const [portfolios, programas, utilizadores, contagens] = await Promise.all([
    db.select({ p: schema.portfolios, resp: schema.utilizadores.nome }).from(schema.portfolios)
      .leftJoin(schema.utilizadores, eq(schema.portfolios.responsavelId, schema.utilizadores.id)).orderBy(asc(schema.portfolios.nome)),
    db.select({ p: schema.programas, gestor: schema.utilizadores.nome }).from(schema.programas)
      .leftJoin(schema.utilizadores, eq(schema.programas.gestorId, schema.utilizadores.id)).orderBy(asc(schema.programas.nome)),
    db.select({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.utilizadores).where(eq(schema.utilizadores.ativo, true)).orderBy(asc(schema.utilizadores.nome)),
    db.select({ portfolioId: schema.projetos.portfolioId, programaId: schema.projetos.programaId, n: sql<number>`count(*)::int` })
      .from(schema.projetos).where(filtroVisibilidade(u)).groupBy(schema.projetos.portfolioId, schema.projetos.programaId),
  ]);
  const nPf = (id: string) => contagens.filter((c) => c.portfolioId === id).reduce((a, c) => a + c.n, 0);
  const nPr = (id: string) => contagens.filter((c) => c.programaId === id).reduce((a, c) => a + c.n, 0);
  return (
    <div className="space-y-5">
      <Titulo sub="Hierarquia Portfolio > Programa > Projeto">Portfolios e programas</Titulo>
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 lg:grid-cols-2">
        {portfolios.map(({ p, resp }) => (
          <Cartao key={p.id} titulo={p.nome} acoes={<Link className="text-sm text-slate-600 hover:underline" href={`/projetos?portfolio=${p.id}`}>{nPf(p.id)} projeto(s) →</Link>}>
            {p.descricao && <p className="mb-2 text-sm text-slate-600">{p.descricao}</p>}
            <p className="mb-3 text-xs text-slate-500">Responsável: {resp ?? "—"}</p>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Programas</h3>
            <ul className="space-y-1 text-sm">
              {programas.filter((x) => x.p.portfolioId === p.id).map(({ p: pr, gestor }) => (
                <li key={pr.id} className="flex justify-between rounded bg-slate-50 px-2 py-1">
                  <span>{pr.nome} <span className="text-xs text-slate-500">· {gestor ?? "sem gestor"}</span></span>
                  <Link className="text-xs text-slate-600 hover:underline" href={`/projetos?programa=${pr.id}`}>{nPr(pr.id)} projeto(s)</Link>
                </li>
              ))}
              {!programas.some((x) => x.p.portfolioId === p.id) && <li className="text-xs text-slate-500">Sem programas.</li>}
            </ul>
          </Cartao>
        ))}
      </div>
      {gere && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Cartao titulo="Novo portfolio">
            <form action={criarPortfolio} className="space-y-3">
              <Campo rotulo="Nome"><Entrada name="nome" required /></Campo>
              <Campo rotulo="Descrição"><Entrada name="descricao" /></Campo>
              <Campo rotulo="Responsável">
                <Selecao name="responsavelId" defaultValue=""><option value="">—</option>{utilizadores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecao>
              </Campo>
              <Botao>Criar portfolio</Botao>
            </form>
          </Cartao>
          <Cartao titulo="Novo programa">
            <form action={criarPrograma} className="space-y-3">
              <Campo rotulo="Portfolio">
                <Selecao name="portfolioId" required>{portfolios.map(({ p }) => <option key={p.id} value={p.id}>{p.nome}</option>)}</Selecao>
              </Campo>
              <Campo rotulo="Nome"><Entrada name="nome" required /></Campo>
              <Campo rotulo="Descrição"><Entrada name="descricao" /></Campo>
              <Campo rotulo="Gestor do programa">
                <Selecao name="gestorId" defaultValue=""><option value="">—</option>{utilizadores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecao>
              </Campo>
              <Botao disabled={portfolios.length === 0}>Criar programa</Botao>
            </form>
          </Cartao>
        </div>
      )}
    </div>
  );
}
