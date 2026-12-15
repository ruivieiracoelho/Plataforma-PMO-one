import Link from "next/link";
import { and, asc, eq, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { FASES } from "@/lib/dominio";
import { Cartao, Etiqueta, FaseEtiqueta, LinkBotao, Rag, Selecao, Tabela, Titulo, dataPT, Botao } from "@/components/ui";

const ESTADOS = { rascunho: "Rascunho", ativo: "Ativo", suspenso: "Suspenso", cancelado: "Cancelado", encerrado: "Encerrado" } as const;

export default async function PaginaProjetos({ searchParams }: PageProps<"/projetos">) {
  const u = await exigirUtilizador();
  const sp = await searchParams;
  const f = (k: string) => (typeof sp[k] === "string" && sp[k] ? (sp[k] as string) : null);
  const conds: SQL[] = [filtroVisibilidade(u)];
  if (f("portfolio")) conds.push(eq(schema.projetos.portfolioId, f("portfolio")!));
  if (f("programa")) conds.push(eq(schema.projetos.programaId, f("programa")!));
  if (f("fase")) conds.push(eq(schema.projetos.faseAtual, f("fase") as (typeof FASES)[number]));
  if (f("estado")) conds.push(eq(schema.projetos.estado, f("estado") as keyof typeof ESTADOS));
  const gestores = db.$with("gestores").as(
    db.select({ projetoId: schema.membrosProjeto.projetoId, nome: schema.utilizadores.nome })
      .from(schema.membrosProjeto).innerJoin(schema.utilizadores, eq(schema.membrosProjeto.utilizadorId, schema.utilizadores.id))
      .where(eq(schema.membrosProjeto.papel, "gestor")),
  );
  const [lista, portfolios, programas] = await Promise.all([
    db.with(gestores).select({ p: schema.projetos, portfolio: schema.portfolios.nome, programa: schema.programas.nome, gestor: gestores.nome })
      .from(schema.projetos)
      .innerJoin(schema.portfolios, eq(schema.projetos.portfolioId, schema.portfolios.id))
      .leftJoin(schema.programas, eq(schema.projetos.programaId, schema.programas.id))
      .leftJoin(gestores, eq(gestores.projetoId, schema.projetos.id))
      .where(and(...conds)).orderBy(asc(schema.projetos.numero)),
    db.select().from(schema.portfolios).orderBy(asc(schema.portfolios.nome)),
    db.select().from(schema.programas).orderBy(asc(schema.programas.nome)),
  ]);
  const criar = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  return (
    <div className="space-y-4">
      <Titulo sub={`${lista.length} projeto(s)`} acoes={<><LinkBotao variante="secundario" href="/exportar/projetos" prefetch={false}>Exportar projetos</LinkBotao><LinkBotao variante="secundario" href="/exportar/riscos" prefetch={false}>Exportar riscos</LinkBotao><LinkBotao variante="secundario" href="/exportar/registos" prefetch={false}>Exportar ações</LinkBotao>{criar && <LinkBotao href="/projetos/novo">Novo projeto</LinkBotao>}</>}>Projetos</Titulo>
      <Cartao>
        <form className="mb-3 flex flex-wrap items-end gap-2 text-sm">
          <Selecao name="portfolio" defaultValue={f("portfolio") ?? ""} className="w-auto" aria-label="Portfolio">
            <option value="">Todos os portfolios</option>{portfolios.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </Selecao>
          <Selecao name="programa" defaultValue={f("programa") ?? ""} className="w-auto" aria-label="Programa">
            <option value="">Todos os programas</option>{programas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </Selecao>
          <Selecao name="fase" defaultValue={f("fase") ?? ""} className="w-auto" aria-label="Fase">
            <option value="">Todas as fases</option>{FASES.map((x) => <option key={x}>{x}</option>)}
          </Selecao>
          <Selecao name="estado" defaultValue={f("estado") ?? ""} className="w-auto" aria-label="Estado">
            <option value="">Todos os estados</option>{Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Selecao>
          <Botao variante="secundario">Filtrar</Botao>
          <Link href="/projetos" className="text-xs text-slate-500 hover:underline">Limpar</Link>
        </form>
        <Tabela cabecalho={["Código", "Projeto", "Portfolio / Programa", "Gestor", "Fase", "Estado", "RAG", "Fim previsto"]} vazio={lista.length === 0}>
          {lista.map(({ p, portfolio, programa, gestor }) => (
            <tr key={p.id} className="hover:bg-slate-50">
              <td className="px-2 py-2 font-mono text-xs"><Link href={`/projetos/${p.id}`} className="hover:underline">{p.codigo}</Link></td>
              <td className="px-2 py-2 font-medium"><Link href={`/projetos/${p.id}`} className="hover:underline">{p.nome}</Link> {p.confidencial && <Etiqueta cor="vermelho">Confidencial</Etiqueta>}</td>
              <td className="px-2 py-2 text-slate-600">{portfolio}{programa && <span className="text-slate-400"> / {programa}</span>}</td>
              <td className="px-2 py-2">{gestor ?? "—"}</td>
              <td className="px-2 py-2"><FaseEtiqueta fase={p.faseAtual} /></td>
              <td className="px-2 py-2">{ESTADOS[p.estado]}</td>
              <td className="px-2 py-2"><Rag valor={p.rag} /></td>
              <td className="px-2 py-2">{dataPT(p.fimPrevisto)}</td>
            </tr>
          ))}
        </Tabela>
      </Cartao>
    </div>
  );
}
