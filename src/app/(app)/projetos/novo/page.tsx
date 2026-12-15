import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { Botao, Campo, Cartao, Entrada, AreaTexto, Selecao, Titulo } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { novoProjeto } from "@/app/acoes/projeto";

export default async function PaginaNovoProjeto({ searchParams }: PageProps<"/projetos/novo">) {
  const u = await exigirUtilizador();
  if (!(u.papelGlobal === "admin" || u.papelGlobal === "pmo")) notFound();
  const [portfolios, programas, utilizadores, modelos] = await Promise.all([
    db.select().from(schema.portfolios).orderBy(asc(schema.portfolios.nome)),
    db.select({ pr: schema.programas, pf: schema.portfolios.nome }).from(schema.programas).innerJoin(schema.portfolios, eq(schema.programas.portfolioId, schema.portfolios.id)).orderBy(asc(schema.programas.nome)),
    db.select({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.utilizadores).where(eq(schema.utilizadores.ativo, true)).orderBy(asc(schema.utilizadores.nome)),
    db.select({ id: schema.modelosProjeto.id, nome: schema.modelosProjeto.nome }).from(schema.modelosProjeto).orderBy(asc(schema.modelosProjeto.nome)),
  ]);
  const opcoesU = <><option value="">—</option>{utilizadores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</>;
  return (
    <div className="max-w-3xl">
      <Titulo sub="O código PRJ.NNNN é atribuído automaticamente ao criar.">Novo projeto</Titulo>
      <Mensagens searchParams={searchParams} />
      {portfolios.length === 0 ? <p className="text-sm">Crie primeiro um portfolio em Portfolios e programas.</p> : (
        <Cartao>
          <form action={novoProjeto} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Campo rotulo="Nome do projeto"><Entrada name="nome" required maxLength={120} /></Campo></div>
            {modelos.length > 0 && <div className="sm:col-span-2"><Campo rotulo="Modelo" ajuda="Pré-preenche WBS, requisitos, riscos, comunicação e alocações por perfil"><Selecao name="modeloId"><option value="">Sem modelo</option>{modelos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</Selecao></Campo></div>}
            <div className="sm:col-span-2"><Campo rotulo="Descrição"><AreaTexto name="descricao" rows={3} /></Campo></div>
            <Campo rotulo="Portfolio"><Selecao name="portfolioId" required>{portfolios.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="Programa (opcional)" ajuda="Tem de pertencer ao portfolio escolhido.">
              <Selecao name="programaId" defaultValue=""><option value="">—</option>{programas.map(({ pr, pf }) => <option key={pr.id} value={pr.id}>{pf} / {pr.nome}</option>)}</Selecao>
            </Campo>
            <Campo rotulo="Metodologia de execução">
              <Selecao name="metodologia" defaultValue="waterfall"><option value="waterfall">Waterfall</option><option value="scrum">Scrum</option><option value="kanban">Kanban</option></Selecao>
            </Campo>
            <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" name="confidencial" /> Projeto confidencial</label>
            <Campo rotulo="Início previsto"><Entrada type="date" name="inicioPrevisto" /></Campo>
            <Campo rotulo="Fim previsto" ajuda="Com início e fim, as 5 fases recebem datas previstas iniciais (editáveis)."><Entrada type="date" name="fimPrevisto" /></Campo>
            <Campo rotulo="Gestor de Projeto"><Selecao name="gestorId" defaultValue="">{opcoesU}</Selecao></Campo>
            <Campo rotulo="Owner de negócio"><Selecao name="ownerId" defaultValue="">{opcoesU}</Selecao></Campo>
            <Campo rotulo="Sponsor"><Selecao name="sponsorId" defaultValue="">{opcoesU}</Selecao></Campo>
            <div className="sm:col-span-2"><Botao>Criar projeto</Botao></div>
          </form>
        </Cartao>
      )}
    </div>
  );
}
