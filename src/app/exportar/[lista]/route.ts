import { NextResponse, type NextRequest } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { obterUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { severidade } from "@/lib/dominio";

const csv = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const ficheiro = (nome: string, linhas: unknown[][]) => new NextResponse("﻿" + linhas.map((l) => l.map(csv).join(";")).join("\r\n"), {
  headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${nome}-${new Date().toISOString().slice(0, 10)}.csv"` },
});

/** Exportação CSV (abre no Excel) das listas de portfolio, respeitando a visibilidade de projetos confidenciais. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/exportar/[lista]">) {
  const u = await obterUtilizador();
  if (!u) return new NextResponse("Sessão necessária", { status: 401 });
  const { lista } = await ctx.params;
  const vis = filtroVisibilidade(u);
  if (lista === "projetos") {
    const rs = await db.select({ p: schema.projetos, pf: schema.portfolios.nome, pr: schema.programas.nome }).from(schema.projetos)
      .innerJoin(schema.portfolios, eq(schema.projetos.portfolioId, schema.portfolios.id)).leftJoin(schema.programas, eq(schema.projetos.programaId, schema.programas.id))
      .where(vis).orderBy(asc(schema.projetos.numero));
    return ficheiro("projetos", [["Código", "Nome", "Portfolio", "Programa", "Fase", "Estado", "RAG", "Início previsto", "Fim previsto", "Confidencial"],
      ...rs.map(({ p, pf, pr }) => [p.codigo, p.nome, pf, pr, p.faseAtual, p.estado, p.rag, p.inicioPrevisto, p.fimPrevisto, p.confidencial ? "sim" : "não"])]);
  }
  if (lista === "riscos") {
    const rs = await db.select({ r: schema.riscos, codigo: schema.projetos.codigo, nome: schema.projetos.nome }).from(schema.riscos)
      .innerJoin(schema.projetos, eq(schema.riscos.projetoId, schema.projetos.id)).where(vis).orderBy(asc(schema.projetos.numero));
    return ficheiro("riscos", [["Projeto", "Nome", "Risco", "Probabilidade", "Impacto", "Severidade", "Mitigação", "Responsável", "Estado"],
      ...rs.map(({ r, codigo, nome }) => [codigo, nome, r.descricao, r.probabilidade, r.impacto, severidade(r.probabilidade, r.impacto), r.mitigacao, r.responsavel, r.estado])]);
  }
  if (lista === "registos") {
    const rs = await db.select({ r: schema.registos, codigo: schema.projetos.codigo, nome: schema.projetos.nome, resp: schema.utilizadores.nome }).from(schema.registos)
      .innerJoin(schema.projetos, eq(schema.registos.projetoId, schema.projetos.id)).leftJoin(schema.utilizadores, eq(schema.registos.responsavelId, schema.utilizadores.id))
      .where(and(vis)).orderBy(asc(schema.projetos.numero));
    return ficheiro("issues-decisoes-acoes", [["Projeto", "Nome", "Tipo", "Descrição", "Responsável", "Data limite", "Estado"],
      ...rs.map(({ r, codigo, nome, resp }) => [codigo, nome, r.tipo, r.descricao, resp ?? r.responsavelTexto, r.dataLimite, r.estado])]);
  }
  return new NextResponse("Lista desconhecida", { status: 404 });
}
