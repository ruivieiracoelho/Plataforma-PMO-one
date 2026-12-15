"use server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { auditar, contextoProjetoAcao, ErroPermissao } from "@/lib/servico";
import { executar, ErroValidacao, obrigatorio, texto, textoOuNull } from "@/lib/acao";
import { NOMES_TIPO_DOC } from "@/lib/dominio";

const rota = (id: string, sub: string) => `/projetos/${id}/${sub}`;
const num = (fd: FormData, k: string): string => {
  const v = texto(fd, k).replace(/\s/g, "").replace(",", ".");
  if (!v) return "0";
  if (!/^-?\d+(\.\d+)?$/.test(v)) throw new ErroValidacao(`Valor numérico inválido em "${k}".`);
  return v;
};

// ---------- Finanças ----------
export async function adicionarLinhaCusto(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "financas"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    if (!c.pode("ver_orcamento")) throw new ErroPermissao();
    const categoria = texto(fd, "categoria");
    if (!["interno", "fornecedor", "outro"].includes(categoria)) throw new ErroValidacao("Categoria inválida.");
    const natureza = texto(fd, "natureza");
    if (!["capex", "opex"].includes(natureza)) throw new ErroValidacao("Natureza inválida.");
    const horas = texto(fd, "horas") ? num(fd, "horas") : null;
    const rate = texto(fd, "rate") ? num(fd, "rate") : null;
    let orcado = num(fd, "orcado");
    if (categoria === "interno" && horas && rate && orcado === "0") orcado = String(Number(horas) * Number(rate));
    const previsao = texto(fd, "previsao") ? num(fd, "previsao") : orcado;
    const [l] = await db.insert(schema.linhasCusto).values({
      projetoId: id, categoria, natureza, descricao: obrigatorio(fd, "descricao", "Descrição"), fornecedor: textoOuNull(fd, "fornecedor"),
      horas, rate, orcado, real: num(fd, "real"), previsao,
    }).returning();
    await auditar(db, c.u, { entidade: "linha_custo", entidadeId: l.id, projetoId: id, acao: "criar", depois: l });
    return "Linha de custo adicionada.";
  });
}

export async function atualizarLinhaCusto(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "financas"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    if (!c.pode("ver_orcamento")) throw new ErroPermissao();
    const lid = texto(fd, "id");
    if (fd.get("eliminar") === "1") {
      await db.delete(schema.linhasCusto).where(and(eq(schema.linhasCusto.id, lid), eq(schema.linhasCusto.projetoId, id)));
      await auditar(db, c.u, { entidade: "linha_custo", entidadeId: lid, projetoId: id, acao: "eliminar" });
      return "Linha eliminada.";
    }
    const novo = { real: num(fd, "real"), previsao: num(fd, "previsao"), atualizadoEm: new Date() };
    await db.update(schema.linhasCusto).set(novo).where(and(eq(schema.linhasCusto.id, lid), eq(schema.linhasCusto.projetoId, id)));
    await auditar(db, c.u, { entidade: "linha_custo", entidadeId: lid, projetoId: id, acao: "alterar", depois: novo });
    return "Linha atualizada.";
  });
}

/** Aprovação do orçamento: PMO ou Sponsor. Fixa o valor aprovado igual ao orçado atual. */
export async function aprovarOrcamento(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "financas"), async () => {
    const c = await contextoProjetoAcao(id, "ver_orcamento");
    if (!c.papeisAprovacao.length) throw new ErroPermissao("Só o PMO ou o Sponsor aprovam o orçamento.");
    const linhas = await db.select().from(schema.linhasCusto).where(eq(schema.linhasCusto.projetoId, id));
    if (!linhas.length) throw new ErroValidacao("Não há linhas de custo para aprovar.");
    const total = linhas.reduce((a, l) => a + Number(l.orcado), 0).toFixed(2);
    const valores = { aprovado: true, valorAprovado: total, aprovadoPor: c.u.id, aprovadoEm: new Date() };
    await db.insert(schema.orcamentos).values({ projetoId: id, ...valores }).onConflictDoUpdate({ target: schema.orcamentos.projetoId, set: valores });
    await auditar(db, c.u, { entidade: "orcamento", entidadeId: id, projetoId: id, acao: "aprovar", depois: valores });
    return "Orçamento aprovado.";
  });
}

// ---------- Entrega e fecho ----------
export async function adicionarDeliverable(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "fecho"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const [d] = await db.insert(schema.deliverables).values({ projetoId: id, nome: obrigatorio(fd, "nome", "Nome") }).returning();
    await auditar(db, c.u, { entidade: "deliverable", entidadeId: d.id, projetoId: id, acao: "criar", depois: d });
    return "Deliverable adicionado.";
  });
}

/** Aceitação formal: Owner de negócio, Sponsor ou PMO. */
export async function aceitarDeliverable(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "fecho"), async () => {
    const c = await contextoProjetoAcao(id, "ver_projeto");
    const pode = c.papeis.includes("owner") || c.papeisAprovacao.length > 0;
    if (!pode || c.u.papelGlobal === "leitor") throw new ErroPermissao("Só o Owner, o Sponsor ou o PMO aceitam deliverables.");
    const did = texto(fd, "id");
    await db.update(schema.deliverables).set({ aceite: true, aceitePor: c.u.id, aceiteEm: new Date() }).where(and(eq(schema.deliverables.id, did), eq(schema.deliverables.projetoId, id)));
    await auditar(db, c.u, { entidade: "deliverable", entidadeId: did, projetoId: id, acao: "aceitar" });
    return "Deliverable aceite.";
  });
}

export async function guardarEncerramento(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "fecho"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const novo = { retroAmbito: textoOuNull(fd, "retroAmbito"), retroGeral: textoOuNull(fd, "retroGeral"), handover: textoOuNull(fd, "handover"), comunicacaoFecho: textoOuNull(fd, "comunicacaoFecho") };
    await db.insert(schema.encerramentos).values({ projetoId: id, ...novo }).onConflictDoUpdate({ target: schema.encerramentos.projetoId, set: { ...novo, atualizadoEm: new Date() } });
    await auditar(db, c.u, { entidade: "encerramento", entidadeId: id, projetoId: id, acao: "alterar", depois: novo });
    return "Encerramento guardado.";
  });
}

export async function darSignoff(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "fecho"), async () => {
    const c = await contextoProjetoAcao(id, "ver_projeto");
    if (!c.papeis.includes("owner") || c.u.papelGlobal === "leitor") throw new ErroPermissao("O sign-off é dado pelo Owner de negócio.");
    const pend = await db.select({ id: schema.deliverables.id }).from(schema.deliverables).where(and(eq(schema.deliverables.projetoId, id), eq(schema.deliverables.aceite, false))).limit(1);
    if (pend.length) throw new ErroValidacao("Ainda há deliverables por aceitar.");
    const v = { signoffPor: c.u.id, signoffEm: new Date(), notaSignoff: textoOuNull(fd, "nota") };
    await db.insert(schema.encerramentos).values({ projetoId: id, ...v }).onConflictDoUpdate({ target: schema.encerramentos.projetoId, set: v });
    await auditar(db, c.u, { entidade: "encerramento", entidadeId: id, projetoId: id, acao: "signoff", depois: v });
    return "Sign-off registado.";
  });
}

export async function adicionarLicao(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "fecho"), async () => {
    const c = await contextoProjetoAcao(id, "ver_projeto");
    if (c.u.papelGlobal === "leitor" || (!c.pode("editar_projeto") && c.papeis.length === 0)) throw new ErroPermissao();
    const [l] = await db.insert(schema.licoesAprendidas).values({
      projetoId: id, categoria: obrigatorio(fd, "categoria", "Categoria"), oQueCorreu: obrigatorio(fd, "oQueCorreu", "O que aconteceu"),
      recomendacao: obrigatorio(fd, "recomendacao", "Recomendação"), etiquetas: textoOuNull(fd, "etiquetas"), autorId: c.u.id,
    }).returning();
    await auditar(db, c.u, { entidade: "licao", entidadeId: l.id, projetoId: id, acao: "criar", depois: l });
    return "Lição aprendida registada.";
  });
}

// ---------- Documentos e dependências ----------
export async function adicionarDocumento(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "documentos"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const ligacao = obrigatorio(fd, "ligacao", "Ligação");
    if (!/^https:\/\//i.test(ligacao)) throw new ErroValidacao("A ligação tem de começar por https://");
    const tipo = texto(fd, "tipo");
    if (!(tipo in NOMES_TIPO_DOC)) throw new ErroValidacao("Tipo de documento inválido.");
    const fase = textoOuNull(fd, "fase") as "START" | "PLAN" | "EXECUTE" | "DELIVER" | "FINISH" | null;
    const [d] = await db.insert(schema.documentos).values({
      projetoId: id, tipo, fase, nome: obrigatorio(fd, "nome", "Nome"), ligacao, versao: textoOuNull(fd, "versao"), autorId: c.u.id,
    }).returning();
    await auditar(db, c.u, { entidade: "documento", entidadeId: d.id, projetoId: id, acao: "criar", depois: d });
    return "Documento registado.";
  });
}

export async function gerirDependencia(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "documentos"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    if (fd.get("eliminar")) {
      await db.delete(schema.dependencias).where(and(eq(schema.dependencias.id, texto(fd, "eliminar")), eq(schema.dependencias.destinoId, id)));
      return "Dependência removida.";
    }
    const origem = obrigatorio(fd, "origemId", "Projeto");
    if (origem === id) throw new ErroValidacao("Um projeto não depende de si próprio.");
    await db.insert(schema.dependencias).values({ origemId: origem, destinoId: id, tipo: texto(fd, "tipo") || "fim_inicio", descricao: textoOuNull(fd, "descricao") }).onConflictDoNothing();
    await auditar(db, c.u, { entidade: "dependencia", entidadeId: origem, projetoId: id, acao: "criar" });
    return "Dependência registada.";
  });
}
