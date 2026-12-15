"use server";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { auditar, exigirGlobal } from "@/lib/servico";
import { executar, obrigatorio, textoOuNull } from "@/lib/acao";

const R = "/portfolios";

export async function criarPortfolio(fd: FormData) {
  await executar(R, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "gerir_portfolio");
    const [p] = await db.insert(schema.portfolios).values({
      nome: obrigatorio(fd, "nome", "Nome"), descricao: textoOuNull(fd, "descricao"), responsavelId: textoOuNull(fd, "responsavelId"),
    }).returning();
    await auditar(db, u, { entidade: "portfolio", entidadeId: p.id, acao: "criar", depois: p });
    return "Portfolio criado.";
  });
}

export async function criarPrograma(fd: FormData) {
  await executar(R, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "gerir_portfolio");
    const [p] = await db.insert(schema.programas).values({
      portfolioId: obrigatorio(fd, "portfolioId", "Portfolio"), nome: obrigatorio(fd, "nome", "Nome"),
      descricao: textoOuNull(fd, "descricao"), gestorId: textoOuNull(fd, "gestorId"),
    }).returning();
    await auditar(db, u, { entidade: "programa", entidadeId: p.id, acao: "criar", depois: p });
    return "Programa criado.";
  });
}
