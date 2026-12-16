"use server";
import { eq, like } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { auditar, criarProjeto, exigirGlobal } from "@/lib/servico";
import { executar, ErroValidacao, texto } from "@/lib/acao";
import { lerCsvProjetos, PREFIXO_ORIGEM } from "@/lib/importacao";

const R = "/admin/importar";

/** Importa projetos de um CSV: cria cada projeto pelo fluxo normal e acerta estado e fase. Não repete projetos já importados. */
export async function importarProjetos(fd: FormData) {
  await executar(R, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "criar_projeto");
    exigirGlobal(u, "gerir_portfolio");
    const f = fd.get("ficheiro");
    if (!(f instanceof File) || f.size === 0) throw new ErroValidacao("Escolha um ficheiro CSV.");
    if (f.size > 1_000_000) throw new ErroValidacao("O ficheiro tem mais de 1 MB.");
    const { linhas, erros } = lerCsvProjetos(await f.text());
    if (linhas.length === 0) throw new ErroValidacao(erros[0] ?? "Nenhuma linha válida.");

    const nomePortfolio = texto(fd, "portfolio") || "Importados";
    let [pf] = await db.select().from(schema.portfolios).where(eq(schema.portfolios.nome, nomePortfolio));
    if (!pf) {
      [pf] = await db.insert(schema.portfolios).values({ nome: nomePortfolio }).returning();
      await auditar(db, u, { entidade: "portfolio", entidadeId: pf.id, acao: "criar", depois: pf });
    }

    const existentes = await db.select({ descricao: schema.projetos.descricao }).from(schema.projetos)
      .where(like(schema.projetos.descricao, `${PREFIXO_ORIGEM}%`));
    const jaImportadas = new Set(existentes.map((e) => (e.descricao ?? "").split("\n")[0].slice(PREFIXO_ORIGEM.length)));

    let criados = 0, ignorados = 0;
    for (const l of linhas) {
      if (jaImportadas.has(l.chave)) { ignorados++; continue; }
      const descricao = `${PREFIXO_ORIGEM}${l.chave}${l.codigoOrigem ? `\nCódigo de origem: ${l.codigoOrigem}` : ""}`;
      const p = await criarProjeto(u, { nome: l.nome, descricao, portfolioId: pf.id, metodologia: "waterfall", confidencial: false });
      {
        await db.update(schema.projetos).set({ estado: l.estado, faseAtual: l.fase }).where(eq(schema.projetos.id, p.id));
        await auditar(db, u, { entidade: "projeto", entidadeId: p.id, projetoId: p.id, acao: "importar", antes: { estado: p.estado, faseAtual: p.faseAtual }, depois: { estado: l.estado, faseAtual: l.fase, origem: l.chave } });
      }
      criados++;
    }
    const partes = [`${criados} projeto(s) criado(s) no portfolio "${nomePortfolio}"`];
    if (ignorados) partes.push(`${ignorados} já existiam`);
    if (erros.length) partes.push(`${erros.length} linha(s) com erro: ${erros.slice(0, 5).join(" ")}${erros.length > 5 ? " …" : ""}`);
    return partes.join("; ") + ".";
  });
}
