"use server";
import { and, asc, eq, inArray, max, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { auditar, contextoProjetoAcao, ErroPermissao } from "@/lib/servico";
import { executar, ErroValidacao, obrigatorio, texto, textoOuNull } from "@/lib/acao";

const rota = (id: string, pid?: string) => `/projetos/${id}/procurement${pid ? `?p=${pid}` : ""}`;
/** Garante que o procurement pertence ao projeto. */
async function doProjeto(projetoId: string, pid: string) {
  const [p] = await db.select().from(schema.procurements).where(and(eq(schema.procurements.id, pid), eq(schema.procurements.projetoId, projetoId))).limit(1);
  if (!p) throw new ErroValidacao("Processo não encontrado.");
  return p;
}

export async function criarProcurement(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const [p] = await db.insert(schema.procurements).values({ projetoId: id, titulo: obrigatorio(fd, "titulo", "Título"), prazoRespostas: textoOuNull(fd, "prazoRespostas") }).returning();
    await auditar(db, c.u, { entidade: "procurement", entidadeId: p.id, projetoId: id, acao: "criar", depois: p });
    return "Processo criado.";
  });
}

export async function adicionarFornecedor(fd: FormData) {
  const id = texto(fd, "projetoId"), pid = texto(fd, "procurementId");
  await executar(rota(id, pid), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    await doProjeto(id, pid);
    const v = texto(fd, "valorProposta").replace(",", ".");
    if (v && (!Number.isFinite(Number(v)) || Number(v) < 0)) throw new ErroValidacao("Valor inválido.");
    if (v && !c.pode("ver_orcamento")) throw new ErroPermissao("Só quem vê o orçamento pode registar valores de propostas.");
    const [f] = await db.insert(schema.procFornecedores).values({ procurementId: pid, nome: obrigatorio(fd, "nome", "Fornecedor"), contacto: textoOuNull(fd, "contacto"), valorProposta: v || null }).returning();
    await auditar(db, c.u, { entidade: "proc_fornecedor", entidadeId: f.id, projetoId: id, acao: "criar", depois: { nome: f.nome } });
    return "Fornecedor adicionado.";
  });
}

export async function atualizarFornecedor(fd: FormData) {
  const id = texto(fd, "projetoId"), pid = texto(fd, "procurementId");
  await executar(rota(id, pid), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    await doProjeto(id, pid);
    const fid = texto(fd, "id");
    const onde = and(eq(schema.procFornecedores.id, fid), eq(schema.procFornecedores.procurementId, pid));
    if (fd.get("eliminar") === "1") { await db.delete(schema.procFornecedores).where(onde); return "Fornecedor removido."; }
    if (!c.pode("ver_orcamento")) throw new ErroPermissao();
    const v = texto(fd, "valorProposta").replace(",", ".");
    if (v && (!Number.isFinite(Number(v)) || Number(v) < 0)) throw new ErroValidacao("Valor inválido.");
    await db.update(schema.procFornecedores).set({ valorProposta: v || null, atualizadoEm: new Date() }).where(onde);
    await auditar(db, c.u, { entidade: "proc_fornecedor", entidadeId: fid, projetoId: id, acao: "alterar", depois: { valorProposta: v } });
    return "Proposta atualizada.";
  });
}

export async function adicionarRequisitoRfp(fd: FormData) {
  const id = texto(fd, "projetoId"), pid = texto(fd, "procurementId");
  await executar(rota(id, pid), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    await doProjeto(id, pid);
    const [{ m }] = await db.select({ m: max(schema.procRequisitos.numero) }).from(schema.procRequisitos).where(eq(schema.procRequisitos.procurementId, pid));
    let n = m ?? 0;
    if (fd.get("importar") === "1") {
      // Importa os requisitos aprovados/propostos do DRN que ainda não estão no RFP.
      const existentes = new Set((await db.select({ d: schema.procRequisitos.descricao }).from(schema.procRequisitos).where(eq(schema.procRequisitos.procurementId, pid))).map((x) => x.d));
      const drn = await db.select().from(schema.requisitos).where(and(eq(schema.requisitos.projetoId, id), ne(schema.requisitos.estado, "rejeitado"))).orderBy(asc(schema.requisitos.numero));
      const novos = drn.filter((r) => !existentes.has(r.descricao)).map((r) => ({ procurementId: pid, numero: ++n, descricao: r.descricao, mandatorio: r.prioridade === "mandatorio" }));
      if (novos.length) await db.insert(schema.procRequisitos).values(novos);
      await auditar(db, c.u, { entidade: "procurement", entidadeId: pid, projetoId: id, acao: "importar_requisitos", depois: { n: novos.length } });
      return `${novos.length} requisito(s) importado(s) do DRN.`;
    }
    await db.insert(schema.procRequisitos).values({ procurementId: pid, numero: n + 1, descricao: obrigatorio(fd, "descricao", "Requisito"), mandatorio: fd.get("mandatorio") === "1" });
    return "Requisito adicionado.";
  });
}

const RESP = ["ootb", "configuracao", "customizacao", "terceiros", "nao_cumpre"] as const;
/** Guarda a matriz de respostas (campos r_<requisito>_<fornecedor>). */
export async function guardarRespostas(fd: FormData) {
  const id = texto(fd, "projetoId"), pid = texto(fd, "procurementId");
  await executar(rota(id, pid), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    await doProjeto(id, pid);
    const [reqs, forns] = await Promise.all([
      db.select({ id: schema.procRequisitos.id }).from(schema.procRequisitos).where(eq(schema.procRequisitos.procurementId, pid)),
      db.select({ id: schema.procFornecedores.id }).from(schema.procFornecedores).where(eq(schema.procFornecedores.procurementId, pid)),
    ]);
    await db.transaction(async (tx) => {
      if (reqs.length) await tx.delete(schema.procRespostas).where(inArray(schema.procRespostas.requisitoId, reqs.map((r) => r.id)));
      const linhas = reqs.flatMap((r) => forns.map((f) => ({ r, f, v: texto(fd, `r_${r.id}_${f.id}`) })))
        .filter((x) => x.v !== "")
        .map((x) => {
          if (!RESP.includes(x.v as (typeof RESP)[number])) throw new ErroValidacao("Resposta inválida.");
          return { requisitoId: x.r.id, fornecedorId: x.f.id, resposta: x.v as (typeof RESP)[number] };
        });
      if (linhas.length) await tx.insert(schema.procRespostas).values(linhas);
    });
    await auditar(db, c.u, { entidade: "procurement", entidadeId: pid, projetoId: id, acao: "respostas" });
    return "Respostas guardadas.";
  });
}

const ESTADOS = ["preparacao", "rfp_enviado", "avaliacao", "decidido", "cancelado"] as const;
export async function decidirProcurement(fd: FormData) {
  const id = texto(fd, "projetoId"), pid = texto(fd, "procurementId");
  await executar(rota(id, pid), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    await doProjeto(id, pid);
    const estado = texto(fd, "estado") as (typeof ESTADOS)[number];
    if (!ESTADOS.includes(estado)) throw new ErroValidacao("Estado inválido.");
    const escolhido = textoOuNull(fd, "fornecedorEscolhidoId");
    const justificacao = textoOuNull(fd, "justificacao");
    if (estado === "decidido") {
      if (!escolhido) throw new ErroValidacao("Escolha o fornecedor.");
      if (!justificacao) throw new ErroValidacao("Registe a justificação da decisão.");
      const [f] = await db.select().from(schema.procFornecedores).where(and(eq(schema.procFornecedores.id, escolhido), eq(schema.procFornecedores.procurementId, pid)));
      if (!f) throw new ErroValidacao("Fornecedor inválido.");
    }
    const novo = { estado, fornecedorEscolhidoId: estado === "decidido" ? escolhido : null, justificacao, atualizadoEm: new Date() };
    await db.update(schema.procurements).set(novo).where(eq(schema.procurements.id, pid));
    await auditar(db, c.u, { entidade: "procurement", entidadeId: pid, projetoId: id, acao: "estado", depois: novo });
    return "Processo atualizado.";
  });
}
