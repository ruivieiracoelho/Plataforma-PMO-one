"use server";
import { redirect } from "next/navigation";
import { and, eq, isNull, max } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { auditar, contextoProjetoAcao, criarProjeto, exigirGlobal, notificar, ErroPermissao } from "@/lib/servico";
import { executar, ErroValidacao, inteiro, obrigatorio, texto, textoOuNull, voltar } from "@/lib/acao";
import { proximoCodigoWbs } from "@/lib/dominio";
import { criaCiclo } from "@/lib/gantt";

const rota = (id: string, sub: string) => `/projetos/${id}/${sub}`;
const num = (fd: FormData, k: string): string | null => {
  const v = texto(fd, k).replace(/\s/g, "").replace(",", ".");
  if (!v) return null;
  if (!/^-?\d+(\.\d+)?$/.test(v)) throw new ErroValidacao(`Valor numérico inválido em "${k}".`);
  return v;
};
const umDe = <T extends string>(v: string, ops: readonly T[]): T => {
  if (!ops.includes(v as T)) throw new ErroValidacao("Opção inválida.");
  return v as T;
};

// ---------- Intake ----------
export async function submeterPedido(fd: FormData) {
  await executar("/intake", async () => {
    const u = await exigirUtilizador();
    if (u.papelGlobal === "leitor") throw new ErroPermissao();
    const [p] = await db.insert(schema.pedidosIntake).values({
      titulo: obrigatorio(fd, "titulo", "Título"), problema: obrigatorio(fd, "problema", "Problema"),
      objetivo: obrigatorio(fd, "objetivo", "Objetivo"), area: textoOuNull(fd, "area"),
      urgencia: inteiro(fd, "urgencia", 1, 5), requerenteId: u.id,
    }).returning();
    await auditar(db, u, { entidade: "intake", entidadeId: p.id, acao: "criar", depois: p });
    const pmo = await db.select({ id: schema.utilizadores.id }).from(schema.utilizadores).where(and(eq(schema.utilizadores.papelGlobal, "pmo"), eq(schema.utilizadores.ativo, true)));
    await notificar(db, pmo.map((x) => x.id), `Novo pedido de projeto: ${p.titulo}`, "/intake");
    return "Pedido submetido ao PMO.";
  });
}

export async function triarPedido(fd: FormData) {
  const u = await exigirUtilizador();
  const id = texto(fd, "id");
  const decisao = texto(fd, "decisao");
  let novoProjeto: string | null = null;
  try {
    exigirGlobal(u, "criar_projeto");
    const [p] = await db.select().from(schema.pedidosIntake).where(eq(schema.pedidosIntake.id, id));
    if (!p || p.estado === "aceite" || p.estado === "rejeitado") throw new ErroValidacao("Pedido já decidido.");
    const nota = textoOuNull(fd, "nota");
    if (decisao === "aceitar") {
      const proj = await criarProjeto(u, {
        nome: p.titulo, descricao: p.problema, portfolioId: obrigatorio(fd, "portfolioId", "Portfolio"),
        metodologia: "waterfall", confidencial: false, gestorId: textoOuNull(fd, "gestorId"),
      });
      await db.update(schema.charters).set({ asIs: p.problema, toBe: p.objetivo }).where(eq(schema.charters.projetoId, proj.id));
      await db.update(schema.pedidosIntake).set({ estado: "aceite", notaTriagem: nota, projetoId: proj.id, atualizadoEm: new Date() }).where(eq(schema.pedidosIntake.id, id));
      await notificar(db, [p.requerenteId], `O seu pedido "${p.titulo}" foi aceite: ${proj.codigo}.`, `/projetos/${proj.id}`);
      novoProjeto = proj.id;
    } else if (decisao === "rejeitar" || decisao === "triagem") {
      if (decisao === "rejeitar" && !nota) throw new ErroValidacao("Indique o motivo da rejeição.");
      const estado = decisao === "rejeitar" ? "rejeitado" : "em_triagem";
      await db.update(schema.pedidosIntake).set({ estado, notaTriagem: nota, atualizadoEm: new Date() }).where(eq(schema.pedidosIntake.id, id));
      await notificar(db, [p.requerenteId], `O seu pedido "${p.titulo}" está ${estado === "rejeitado" ? "rejeitado" : "em triagem"}${nota ? `: ${nota}` : ""}.`, "/intake");
    } else throw new ErroValidacao("Decisão inválida.");
    await auditar(db, u, { entidade: "intake", entidadeId: id, acao: `triagem:${decisao}`, depois: { nota } });
  } catch (e) {
    if (e instanceof ErroValidacao || e instanceof ErroPermissao) voltar("/intake", { erro: e.message });
    throw e;
  }
  if (novoProjeto) redirect(`/projetos/${novoProjeto}`);
  voltar("/intake", { ok: "Triagem registada." });
}

// ---------- DRN e requisitos ----------
export async function guardarDrn(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "drn"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const campos = ["visaoGlobal", "inclusoes", "pressupostos", "preRequisitos", "condicionantes", "exclusoes", "impactosPositivos", "impactosNegativos"] as const;
    const novo = Object.fromEntries(campos.map((k) => [k, textoOuNull(fd, k)]));
    await db.insert(schema.drns).values({ projetoId: id, ...novo }).onConflictDoUpdate({ target: schema.drns.projetoId, set: { ...novo, atualizadoEm: new Date() } });
    await auditar(db, c.u, { entidade: "drn", entidadeId: id, projetoId: id, acao: "alterar", depois: novo });
    return "DRN guardado.";
  });
}

export async function adicionarRequisito(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "drn"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const [{ m }] = await db.select({ m: max(schema.requisitos.numero) }).from(schema.requisitos).where(eq(schema.requisitos.projetoId, id));
    const [r] = await db.insert(schema.requisitos).values({
      projetoId: id, numero: (m ?? 0) + 1, descricao: obrigatorio(fd, "descricao", "Descrição"),
      tipo: umDe(texto(fd, "tipo"), ["funcional", "nao_funcional", "negocio", "tecnico"] as const),
      prioridade: umDe(texto(fd, "prioridade"), ["mandatorio", "nice_to_have"] as const), origem: textoOuNull(fd, "origem"),
    }).returning();
    await auditar(db, c.u, { entidade: "requisito", entidadeId: r.id, projetoId: id, acao: "criar", depois: r });
    return "Requisito adicionado.";
  });
}

export async function alterarEstadoRequisito(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "drn"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const estado = umDe(texto(fd, "estado"), ["proposto", "aprovado", "rejeitado"] as const);
    await db.update(schema.requisitos).set({ estado, atualizadoEm: new Date() }).where(and(eq(schema.requisitos.id, texto(fd, "id")), eq(schema.requisitos.projetoId, id)));
    await auditar(db, c.u, { entidade: "requisito", entidadeId: texto(fd, "id"), projetoId: id, acao: "alterar_estado", depois: { estado } });
  });
}

// ---------- Benefícios, objetivos e scoring ----------
export async function adicionarBeneficio(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "beneficios"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const natureza = umDe(texto(fd, "natureza"), ["quantitativo", "qualitativo"] as const);
    const valor = num(fd, "valorPrevisto");
    if (natureza === "quantitativo" && (!valor || !texto(fd, "logicaCalculo"))) throw new ErroValidacao("Benefícios quantitativos precisam de valor previsto e lógica de cálculo.");
    const [b] = await db.insert(schema.beneficios).values({
      projetoId: id, descricao: obrigatorio(fd, "descricao", "Descrição"),
      tipo: umDe(texto(fd, "tipo"), ["financeiro", "eficiencia", "risco", "satisfacao", "regulatorio", "outro"] as const),
      natureza, logicaCalculo: textoOuNull(fd, "logicaCalculo"), valorPrevisto: valor, unidade: textoOuNull(fd, "unidade"),
      responsavel: textoOuNull(fd, "responsavel"), dataPrevista: textoOuNull(fd, "dataPrevista"),
    }).returning();
    await auditar(db, c.u, { entidade: "beneficio", entidadeId: b.id, projetoId: id, acao: "criar", depois: b });
    return "Benefício registado.";
  });
}

export async function medirBeneficio(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "beneficios"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const bid = texto(fd, "beneficioId");
    const [b] = await db.select().from(schema.beneficios).where(and(eq(schema.beneficios.id, bid), eq(schema.beneficios.projetoId, id)));
    if (!b) throw new ErroValidacao("Benefício não encontrado.");
    const v = num(fd, "valorReal");
    if (!v) throw new ErroValidacao("Indique o valor medido.");
    const [m] = await db.insert(schema.medicoesBeneficio).values({ beneficioId: bid, data: obrigatorio(fd, "data", "Data"), valorReal: v, nota: textoOuNull(fd, "nota") }).returning();
    await auditar(db, c.u, { entidade: "medicao_beneficio", entidadeId: m.id, projetoId: id, acao: "criar", depois: m });
    return "Medição registada.";
  });
}

export async function guardarAlinhamento(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "beneficios"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const objetivos = fd.getAll("objetivo").map(String);
    const criterios = await db.select().from(schema.criteriosScoring).where(eq(schema.criteriosScoring.ativo, true));
    await db.transaction(async (tx) => {
      await tx.delete(schema.projetoObjetivos).where(eq(schema.projetoObjetivos.projetoId, id));
      if (objetivos.length) await tx.insert(schema.projetoObjetivos).values(objetivos.map((objetivoId) => ({ projetoId: id, objetivoId })));
      for (const cr of criterios) {
        const raw = texto(fd, `crit:${cr.id}`);
        if (raw === "") { await tx.delete(schema.pontuacoes).where(and(eq(schema.pontuacoes.projetoId, id), eq(schema.pontuacoes.criterioId, cr.id))); continue; }
        const valor = Number(raw);
        if (!Number.isInteger(valor) || valor < 0 || valor > 5) throw new ErroValidacao("Pontuações de 0 a 5.");
        await tx.insert(schema.pontuacoes).values({ projetoId: id, criterioId: cr.id, valor })
          .onConflictDoUpdate({ target: [schema.pontuacoes.projetoId, schema.pontuacoes.criterioId], set: { valor } });
      }
      const [o] = await tx.select().from(schema.orcamentos).where(eq(schema.orcamentos.projetoId, id));
      const horizonte = inteiro(fd, "horizonteAnos", 1, 10);
      if (o) await tx.update(schema.orcamentos).set({ horizonteAnos: horizonte }).where(eq(schema.orcamentos.projetoId, id));
      else await tx.insert(schema.orcamentos).values({ projetoId: id, horizonteAnos: horizonte });
      await auditar(tx, c.u, { entidade: "alinhamento", entidadeId: id, projetoId: id, acao: "alterar", depois: Object.fromEntries(fd) });
    });
    return "Alinhamento estratégico e pontuação guardados.";
  });
}

export async function criarObjetivo(fd: FormData) {
  await executar("/priorizacao", async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "configurar");
    const [o] = await db.insert(schema.objetivosEstrategicos).values({ nome: obrigatorio(fd, "nome", "Nome"), descricao: textoOuNull(fd, "descricao"), periodo: textoOuNull(fd, "periodo") }).returning();
    await auditar(db, u, { entidade: "objetivo", entidadeId: o.id, acao: "criar", depois: o });
    return "Objetivo estratégico criado.";
  });
}

export async function guardarCriterios(fd: FormData) {
  await executar("/priorizacao", async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "configurar");
    const criterios = await db.select().from(schema.criteriosScoring);
    let soma = 0;
    const novos = criterios.map((c) => {
      const ativo = fd.get(`ativo:${c.id}`) === "on";
      const peso = inteiro(fd, `peso:${c.id}`, 0, 100);
      if (ativo) soma += peso;
      return { id: c.id, ativo, peso };
    });
    const novoNome = texto(fd, "novoNome");
    if (novoNome) soma += inteiro(fd, "novoPeso", 0, 100);
    if (soma !== 100) throw new ErroValidacao(`Os pesos dos critérios ativos têm de somar 100 (somam ${soma}).`);
    for (const c of novos) await db.update(schema.criteriosScoring).set({ ativo: c.ativo, peso: c.peso }).where(eq(schema.criteriosScoring.id, c.id));
    if (novoNome) await db.insert(schema.criteriosScoring).values({ nome: novoNome, peso: inteiro(fd, "novoPeso", 0, 100), ordem: criterios.length });
    await auditar(db, u, { entidade: "criterios_scoring", entidadeId: "-", acao: "alterar", depois: Object.fromEntries(fd) });
    return "Critérios guardados.";
  });
}

// ---------- WBS, baselines e plano de comunicação ----------
export async function adicionarTarefa(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "plano"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const paiId = textoOuNull(fd, "paiId");
    let codPai: string | null = null;
    if (paiId) {
      const [pai] = await db.select().from(schema.tarefas).where(and(eq(schema.tarefas.id, paiId), eq(schema.tarefas.projetoId, id)));
      if (!pai) throw new ErroValidacao("Pacote pai inválido.");
      codPai = pai.codigoWbs;
    }
    const irmaos = await db.select({ c: schema.tarefas.codigoWbs }).from(schema.tarefas)
      .where(and(eq(schema.tarefas.projetoId, id), paiId ? eq(schema.tarefas.paiId, paiId) : isNull(schema.tarefas.paiId)));
    const ini = textoOuNull(fd, "inicio"), fim = textoOuNull(fd, "fim");
    if (ini && fim && fim < ini) throw new ErroValidacao("O fim é anterior ao início.");
    const [t] = await db.insert(schema.tarefas).values({
      projetoId: id, paiId, codigoWbs: proximoCodigoWbs(codPai, irmaos.map((x) => x.c)),
      nome: obrigatorio(fd, "nome", "Nome"), responsavel: textoOuNull(fd, "responsavel"), inicio: ini, fim,
      esforcoHoras: num(fd, "esforcoHoras"), marco: fd.get("marco") === "on",
    }).returning();
    await auditar(db, c.u, { entidade: "tarefa", entidadeId: t.id, projetoId: id, acao: "criar", depois: t });
    return `Tarefa ${t.codigoWbs} criada.`;
  });
}

export async function atualizarTarefa(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "plano"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const tid = texto(fd, "id");
    if (fd.get("eliminar") === "1") {
      const filhos = await db.select({ id: schema.tarefas.id }).from(schema.tarefas).where(eq(schema.tarefas.paiId, tid)).limit(1);
      if (filhos.length) throw new ErroValidacao("Elimine primeiro as subtarefas.");
      await db.delete(schema.tarefas).where(and(eq(schema.tarefas.id, tid), eq(schema.tarefas.projetoId, id)));
      await auditar(db, c.u, { entidade: "tarefa", entidadeId: tid, projetoId: id, acao: "eliminar" });
      return "Tarefa eliminada.";
    }
    const ini = textoOuNull(fd, "inicio"), fim = textoOuNull(fd, "fim");
    if (ini && fim && fim < ini) throw new ErroValidacao("O fim é anterior ao início.");
    const novo = { inicio: ini, fim, progresso: inteiro(fd, "progresso", 0, 100), responsavel: textoOuNull(fd, "responsavel"), atualizadoEm: new Date() };
    await db.update(schema.tarefas).set(novo).where(and(eq(schema.tarefas.id, tid), eq(schema.tarefas.projetoId, id)));
    await auditar(db, c.u, { entidade: "tarefa", entidadeId: tid, projetoId: id, acao: "alterar", depois: novo });
    return "Tarefa atualizada.";
  });
}

export async function guardarBaseline(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "plano"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const [tarefas, fases, custos] = await Promise.all([
      db.select().from(schema.tarefas).where(eq(schema.tarefas.projetoId, id)),
      db.select().from(schema.fases).where(eq(schema.fases.projetoId, id)),
      db.select().from(schema.linhasCusto).where(eq(schema.linhasCusto.projetoId, id)),
    ]);
    if (!tarefas.length) throw new ErroValidacao("Crie a WBS antes de guardar a baseline.");
    const snapshot = {
      fimPrevisto: c.projeto.fimPrevisto,
      tarefas: tarefas.map((t) => ({ id: t.id, codigoWbs: t.codigoWbs, nome: t.nome, inicio: t.inicio, fim: t.fim, esforcoHoras: t.esforcoHoras })),
      fases: fases.map((f) => ({ tipo: f.tipo, inicio: f.inicioPrevisto, fim: f.fimPrevisto })),
      custoOrcado: custos.reduce((a, l) => a + Number(l.orcado), 0),
    };
    await db.transaction(async (tx) => {
      await tx.update(schema.baselines).set({ ativa: false }).where(eq(schema.baselines.projetoId, id));
      await tx.insert(schema.baselines).values({ projetoId: id, nome: obrigatorio(fd, "nome", "Nome"), snapshot, autorId: c.u.id });
      await auditar(tx, c.u, { entidade: "baseline", entidadeId: id, projetoId: id, acao: "criar", depois: { nome: texto(fd, "nome") } });
    });
    return "Baseline guardada e ativa.";
  });
}

export async function adicionarComunicacao(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "plano"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    if (fd.get("eliminar")) {
      await db.delete(schema.planoComunicacao).where(and(eq(schema.planoComunicacao.id, texto(fd, "eliminar")), eq(schema.planoComunicacao.projetoId, id)));
      return "Linha removida.";
    }
    const [l] = await db.insert(schema.planoComunicacao).values({
      projetoId: id, destinatario: obrigatorio(fd, "destinatario", "Destinatário"), conteudo: obrigatorio(fd, "conteudo", "Conteúdo"),
      frequencia: obrigatorio(fd, "frequencia", "Frequência"), canal: obrigatorio(fd, "canal", "Canal"),
      responsavel: textoOuNull(fd, "responsavel"), nivelDetalhe: textoOuNull(fd, "nivelDetalhe"),
    }).returning();
    await auditar(db, c.u, { entidade: "comunicacao", entidadeId: l.id, projetoId: id, acao: "criar", depois: l });
    return "Plano de comunicação atualizado.";
  });
}

// ---------- Change requests ----------
export async function criarChangeRequest(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "alteracoes"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const [{ m }] = await db.select({ m: max(schema.changeRequests.numero) }).from(schema.changeRequests).where(eq(schema.changeRequests.projetoId, id));
    const [cr] = await db.insert(schema.changeRequests).values({
      projetoId: id, numero: (m ?? 0) + 1, descricao: obrigatorio(fd, "descricao", "Descrição"),
      justificacao: textoOuNull(fd, "justificacao"), impactoAmbito: textoOuNull(fd, "impactoAmbito"),
      impactoDias: Number(num(fd, "impactoDias") ?? 0) | 0, impactoCusto: num(fd, "impactoCusto") ?? "0",
    }).returning();
    await auditar(db, c.u, { entidade: "change_request", entidadeId: cr.id, projetoId: id, acao: "criar", depois: cr });
    return `CR-${cr.numero} registado.`;
  });
}

/** Análise pelo gestor; decisão (aprovar/rejeitar) pelo PMO ou Sponsor. */
export async function decidirChangeRequest(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "alteracoes"), async () => {
    const c = await contextoProjetoAcao(id, "ver_projeto");
    const acao = umDe(texto(fd, "acao"), ["analisar", "aprovado", "rejeitado"] as const);
    const crId = texto(fd, "id");
    const [cr] = await db.select().from(schema.changeRequests).where(and(eq(schema.changeRequests.id, crId), eq(schema.changeRequests.projetoId, id)));
    if (!cr || ["aprovado", "rejeitado"].includes(cr.estado)) throw new ErroValidacao("Change request já decidido.");
    if (acao === "analisar") {
      if (!c.pode("editar_projeto")) throw new ErroPermissao();
      await db.update(schema.changeRequests).set({ estado: "em_analise", atualizadoEm: new Date() }).where(eq(schema.changeRequests.id, crId));
    } else {
      if (!c.papeisAprovacao.length) throw new ErroPermissao("Só o PMO ou o Sponsor decidem change requests.");
      await db.update(schema.changeRequests).set({ estado: acao, decididoPor: c.u.id, decididoEm: new Date(), atualizadoEm: new Date() }).where(eq(schema.changeRequests.id, crId));
      if (acao === "aprovado" && cr.impactoDias && c.projeto.fimPrevisto) {
        const novoFim = new Date(Date.parse(c.projeto.fimPrevisto) + cr.impactoDias * 86_400_000).toISOString().slice(0, 10);
        await db.update(schema.projetos).set({ fimPrevisto: novoFim }).where(eq(schema.projetos.id, id));
      }
    }
    await auditar(db, c.u, { entidade: "change_request", entidadeId: crId, projetoId: id, acao: `cr:${acao}` });
    return acao === "analisar" ? "Em análise." : `CR-${cr.numero} ${acao}.`;
  });
}

// ---------- V3.2 · Dependências fim-início entre tarefas ----------
export async function adicionarDependenciaTarefa(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "plano"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const pred = texto(fd, "predecessoraId"), suc = texto(fd, "sucessoraId");
    const tarefas = await db.select({ id: schema.tarefas.id, nome: schema.tarefas.nome }).from(schema.tarefas).where(eq(schema.tarefas.projetoId, id));
    if (!tarefas.some((t) => t.id === pred) || !tarefas.some((t) => t.id === suc)) throw new ErroValidacao("Escolha duas tarefas deste projeto.");
    const deps = await db.select().from(schema.dependenciasTarefa).where(eq(schema.dependenciasTarefa.projetoId, id));
    if (deps.some((d) => d.predecessoraId === pred && d.sucessoraId === suc)) throw new ErroValidacao("Essa dependência já existe.");
    if (criaCiclo(deps, pred, suc)) throw new ErroValidacao("Essa dependência criava um ciclo (uma tarefa a depender de si própria).");
    const [d] = await db.insert(schema.dependenciasTarefa).values({ projetoId: id, predecessoraId: pred, sucessoraId: suc }).returning();
    await auditar(db, c.u, { entidade: "dependencia_tarefa", entidadeId: d.id, projetoId: id, acao: "criar", depois: d });
    return "Dependência adicionada.";
  });
}

export async function removerDependenciaTarefa(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "plano"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const did = texto(fd, "id");
    const [antes] = await db.delete(schema.dependenciasTarefa)
      .where(and(eq(schema.dependenciasTarefa.id, did), eq(schema.dependenciasTarefa.projetoId, id))).returning();
    if (antes) await auditar(db, c.u, { entidade: "dependencia_tarefa", entidadeId: did, projetoId: id, acao: "eliminar", antes });
  });
}
