"use server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { auditar, contextoProjetoAcao, ErroPermissao, exigirGlobal } from "@/lib/servico";
import { executar, ErroValidacao, inteiro, obrigatorio, texto, textoOuNull } from "@/lib/acao";
import { FASES } from "@/lib/dominio";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
function intervalo(fd: FormData) {
  const inicio = texto(fd, "inicio"), fim = texto(fd, "fim");
  if (!ISO.test(inicio) || !ISO.test(fim)) throw new ErroValidacao("Indique as datas de início e fim.");
  if (fim < inicio) throw new ErroValidacao("A data de fim é anterior à de início.");
  return { inicio, fim };
}
function decimal(fd: FormData, k: string, rotulo: string, max: number): string | null {
  const v = texto(fd, k).replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max) throw new ErroValidacao(`${rotulo} inválido.`);
  return String(n);
}

// ---------- Equipas e recursos (Admin/PMO) ----------
export async function guardarEquipa(fd: FormData) {
  await executar("/capacidade/recursos", async () => {
    const u = await exigirUtilizador(); exigirGlobal(u, "configurar");
    const nome = obrigatorio(fd, "nome", "Nome da equipa");
    const responsavelId = textoOuNull(fd, "responsavelId");
    const eid = texto(fd, "id");
    if (eid) {
      await db.update(schema.equipas).set({ nome, responsavelId, atualizadoEm: new Date() }).where(eq(schema.equipas.id, eid));
      await auditar(db, u, { entidade: "equipa", entidadeId: eid, acao: "alterar", depois: { nome, responsavelId } });
      return "Equipa atualizada.";
    }
    const [e] = await db.insert(schema.equipas).values({ nome, responsavelId }).onConflictDoNothing().returning();
    if (!e) throw new ErroValidacao("Já existe uma equipa com esse nome.");
    await auditar(db, u, { entidade: "equipa", entidadeId: e.id, acao: "criar", depois: e });
    return "Equipa criada.";
  });
}

function dadosRecurso(fd: FormData) {
  return {
    nome: obrigatorio(fd, "nome", "Nome"),
    perfil: obrigatorio(fd, "perfil", "Perfil"),
    utilizadorId: textoOuNull(fd, "utilizadorId"),
    equipaId: textoOuNull(fd, "equipaId"),
    externo: fd.get("externo") === "1",
    competencias: textoOuNull(fd, "competencias"),
    rate: decimal(fd, "rate", "Rate", 100000),
    horasSemana: decimal(fd, "horasSemana", "Horas por semana", 80) ?? "40",
    percentProjetos: inteiro(fd, "percentProjetos", 0, 100),
  };
}

export async function criarRecurso(fd: FormData) {
  await executar("/capacidade/recursos", async () => {
    const u = await exigirUtilizador(); exigirGlobal(u, "configurar");
    const [r] = await db.insert(schema.recursos).values(dadosRecurso(fd)).returning();
    await auditar(db, u, { entidade: "recurso", entidadeId: r.id, acao: "criar", depois: r });
    return "Recurso criado.";
  });
}

export async function atualizarRecurso(fd: FormData) {
  const rid = texto(fd, "id");
  await executar(`/capacidade/recursos/${rid}`, async () => {
    const u = await exigirUtilizador(); exigirGlobal(u, "configurar");
    const novo = { ...dadosRecurso(fd), ativo: fd.get("ativo") === "1", atualizadoEm: new Date() };
    await db.update(schema.recursos).set(novo).where(eq(schema.recursos.id, rid));
    await auditar(db, u, { entidade: "recurso", entidadeId: rid, acao: "alterar", depois: novo });
    return "Recurso atualizado.";
  });
}

// ---------- Ausências: Admin/PMO, Responsável da equipa ou o próprio ----------
async function podeGerirAusencias(recursoId: string | null) {
  const u = await exigirUtilizador();
  if (u.papelGlobal === "admin" || u.papelGlobal === "pmo") return u;
  if (!recursoId || u.papelGlobal === "leitor") throw new ErroPermissao();
  const [r] = await db.select({ utilizadorId: schema.recursos.utilizadorId, responsavelId: schema.equipas.responsavelId })
    .from(schema.recursos).leftJoin(schema.equipas, eq(schema.recursos.equipaId, schema.equipas.id))
    .where(eq(schema.recursos.id, recursoId)).limit(1);
  if (!r || (r.utilizadorId !== u.id && r.responsavelId !== u.id)) throw new ErroPermissao();
  return u;
}

const TIPOS_AUS = ["ferias", "ausencia", "feriado", "bau", "formacao"] as const;
export async function adicionarAusencia(fd: FormData) {
  const recursoId = textoOuNull(fd, "recursoId");
  await executar(recursoId ? `/capacidade/recursos/${recursoId}` : "/capacidade/recursos", async () => {
    const u = await podeGerirAusencias(recursoId);
    const tipo = texto(fd, "tipo") as (typeof TIPOS_AUS)[number];
    if (!TIPOS_AUS.includes(tipo)) throw new ErroValidacao("Tipo inválido.");
    if (!recursoId && tipo !== "feriado") throw new ErroValidacao("Ausências gerais só podem ser feriados.");
    const { inicio, fim } = intervalo(fd);
    const horasDia = decimal(fd, "horasDia", "Horas por dia", 24);
    const [a] = await db.insert(schema.ausencias).values({ recursoId, tipo, inicio, fim, horasDia, descricao: textoOuNull(fd, "descricao") }).returning();
    await auditar(db, u, { entidade: "ausencia", entidadeId: a.id, acao: "criar", depois: a });
    return "Indisponibilidade registada.";
  });
}

export async function eliminarAusencia(fd: FormData) {
  const aid = texto(fd, "id");
  const [a] = await db.select().from(schema.ausencias).where(eq(schema.ausencias.id, aid)).limit(1);
  const volta = a?.recursoId ? `/capacidade/recursos/${a.recursoId}` : "/capacidade/recursos";
  await executar(volta, async () => {
    if (!a) throw new ErroValidacao("Registo não encontrado.");
    const u = await podeGerirAusencias(a.recursoId);
    await db.delete(schema.ausencias).where(eq(schema.ausencias.id, aid));
    await auditar(db, u, { entidade: "ausencia", entidadeId: aid, acao: "eliminar", antes: a });
    return "Indisponibilidade eliminada.";
  });
}

// ---------- Alocações por projeto (quem edita o projeto) ----------
export async function adicionarAlocacao(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(`/projetos/${id}/alocacoes`, async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const fase = textoOuNull(fd, "fase") as (typeof FASES)[number] | null;
    if (fase && !FASES.includes(fase)) throw new ErroValidacao("Fase inválida.");
    if (fase && !texto(fd, "inicio") && !texto(fd, "fim")) {
      // Sem datas: usa as datas previstas da fase.
      const [f] = await db.select().from(schema.fases).where(and(eq(schema.fases.projetoId, id), eq(schema.fases.tipo, fase))).limit(1);
      if (f?.inicioPrevisto) fd.set("inicio", f.inicioPrevisto);
      if (f?.fimPrevisto) fd.set("fim", f.fimPrevisto);
    }
    const { inicio, fim } = intervalo(fd);
    const recursoId = textoOuNull(fd, "recursoId");
    let perfil = texto(fd, "perfil");
    if (recursoId) {
      const [r] = await db.select().from(schema.recursos).where(eq(schema.recursos.id, recursoId)).limit(1);
      if (!r || !r.ativo) throw new ErroValidacao("Recurso inválido.");
      perfil ||= r.perfil;
    }
    if (!perfil) throw new ErroValidacao("Indique o perfil ou a pessoa.");
    const [a] = await db.insert(schema.alocacoes).values({
      projetoId: id, fase, recursoId, perfil, inicio, fim, percentagem: inteiro(fd, "percentagem", 1, 100), nota: textoOuNull(fd, "nota"),
    }).returning();
    await auditar(db, c.u, { entidade: "alocacao", entidadeId: a.id, projetoId: id, acao: "criar", depois: a });
    return "Alocação adicionada.";
  });
}

/** Atribuir pessoa a uma alocação genérica, alterar % ou eliminar. */
export async function atualizarAlocacao(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(`/projetos/${id}/alocacoes`, async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const aid = texto(fd, "id");
    const onde = and(eq(schema.alocacoes.id, aid), eq(schema.alocacoes.projetoId, id));
    if (fd.get("eliminar") === "1") {
      await db.delete(schema.alocacoes).where(onde);
      await auditar(db, c.u, { entidade: "alocacao", entidadeId: aid, projetoId: id, acao: "eliminar" });
      return "Alocação eliminada.";
    }
    const recursoId = textoOuNull(fd, "recursoId");
    if (recursoId) {
      const [r] = await db.select({ ativo: schema.recursos.ativo }).from(schema.recursos).where(eq(schema.recursos.id, recursoId)).limit(1);
      if (!r?.ativo) throw new ErroValidacao("Recurso inválido.");
    }
    const novo = { recursoId, percentagem: inteiro(fd, "percentagem", 1, 100), atualizadoEm: new Date() };
    await db.update(schema.alocacoes).set(novo).where(onde);
    await auditar(db, c.u, { entidade: "alocacao", entidadeId: aid, projetoId: id, acao: "alterar", depois: novo });
    return "Alocação atualizada.";
  });
}

// ---------- Atividades (levantamento, reuniões, testes, formação, hypercare) ----------
const TIPOS_ATIV = ["levantamento", "reuniao", "teste", "formacao", "hypercare"] as const;
const ESTADOS_ATIV = ["planeado", "em_curso", "concluido", "falhado"] as const;
export async function adicionarAtividade(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(`/projetos/${id}/operacao`, async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const tipo = texto(fd, "tipo") as (typeof TIPOS_ATIV)[number];
    if (!TIPOS_ATIV.includes(tipo)) throw new ErroValidacao("Tipo inválido.");
    const data = textoOuNull(fd, "data"), dataFim = textoOuNull(fd, "dataFim");
    if ((data && !ISO.test(data)) || (dataFim && !ISO.test(dataFim))) throw new ErroValidacao("Data inválida.");
    if (data && dataFim && dataFim < data) throw new ErroValidacao("A data de fim é anterior à de início.");
    const [a] = await db.insert(schema.atividades).values({
      projetoId: id, tipo, subtipo: textoOuNull(fd, "subtipo"), titulo: obrigatorio(fd, "titulo", "Título"), data, dataFim,
      participantes: textoOuNull(fd, "participantes"), responsavel: textoOuNull(fd, "responsavel"),
    }).returning();
    await auditar(db, c.u, { entidade: "atividade", entidadeId: a.id, projetoId: id, acao: "criar", depois: a });
    return "Registo adicionado.";
  });
}
export async function atualizarAtividade(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(`/projetos/${id}/operacao`, async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const aid = texto(fd, "id");
    const onde = and(eq(schema.atividades.id, aid), eq(schema.atividades.projetoId, id));
    if (fd.get("eliminar") === "1") {
      await db.delete(schema.atividades).where(onde);
      await auditar(db, c.u, { entidade: "atividade", entidadeId: aid, projetoId: id, acao: "eliminar" });
      return "Registo eliminado.";
    }
    const estado = texto(fd, "estado") as (typeof ESTADOS_ATIV)[number];
    if (!ESTADOS_ATIV.includes(estado)) throw new ErroValidacao("Estado inválido.");
    const novo = { estado, resultado: textoOuNull(fd, "resultado"), atualizadoEm: new Date() };
    await db.update(schema.atividades).set(novo).where(onde);
    await auditar(db, c.u, { entidade: "atividade", entidadeId: aid, projetoId: id, acao: "alterar", depois: novo });
    return "Registo atualizado.";
  });
}
