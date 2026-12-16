"use server";
import { aplicarModelo, type ConteudoModelo } from "@/lib/modelos";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray, max } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import {
  auditar, contextoProjetoAcao, criarProjeto, estadoChecklist, exigirGlobal, faseDoProjeto, notificar, ErroPermissao,
} from "@/lib/servico";
import { executar, ErroValidacao, inteiro, obrigatorio, texto, textoOuNull, voltar } from "@/lib/acao";
import {
  FASES, type Fase, faseSeguinte, resultadoGate, podeAtribuirLetra, NOMES_GATE, type LetraRaci, type Decisao,
} from "@/lib/dominio";

const CHAVES_AUTO = ["charter", "stakeholders", "equipa", "raci", "pds", "drn", "beneficios", "wbs", "baseline", "comunicacao", "cr", "orcamento", "deliverables", "signoff", "retro", "handover", "licoes"];
const hoje = () => new Date().toISOString().slice(0, 10);
const rota = (id: string, sub = "") => `/projetos/${id}${sub ? "/" + sub : ""}`;
const enumOu = <T extends string>(v: string, ops: readonly T[], msg: string): T => {
  if (!ops.includes(v as T)) throw new ErroValidacao(msg);
  return v as T;
};
const RAGS = ["verde", "ambar", "vermelho"] as const;
const METODOLOGIAS = ["waterfall", "scrum", "kanban"] as const;

// ---------- Projeto ----------
export async function novoProjeto(fd: FormData) {
  const u = await exigirUtilizador();
  let id: string;
  try {
    exigirGlobal(u, "criar_projeto");
    const ini = textoOuNull(fd, "inicioPrevisto");
    const fim = textoOuNull(fd, "fimPrevisto");
    if (ini && fim && fim <= ini) throw new ErroValidacao("A data de fim tem de ser posterior à de início.");
    const p = await criarProjeto(u, {
      nome: obrigatorio(fd, "nome", "Nome"),
      descricao: textoOuNull(fd, "descricao"),
      portfolioId: obrigatorio(fd, "portfolioId", "Portfolio"),
      programaId: textoOuNull(fd, "programaId"),
      metodologia: enumOu(texto(fd, "metodologia"), METODOLOGIAS, "Metodologia inválida."),
      confidencial: fd.get("confidencial") === "on",
      inicioPrevisto: ini, fimPrevisto: fim,
      gestorId: textoOuNull(fd, "gestorId"), ownerId: textoOuNull(fd, "ownerId"), sponsorId: textoOuNull(fd, "sponsorId"),
    });
    id = p.id;
    const modeloId = textoOuNull(fd, "modeloId");
    if (modeloId) {
      const [m] = await db.select().from(schema.modelosProjeto).where(eq(schema.modelosProjeto.id, modeloId)).limit(1);
      if (m) {
        await aplicarModelo(db, id, m.conteudo as ConteudoModelo);
        await auditar(db, u, { entidade: "projeto", entidadeId: id, projetoId: id, acao: "aplicar_modelo", depois: { modelo: m.nome } });
      }
    }
  } catch (e) {
    if (e instanceof ErroValidacao || e instanceof ErroPermissao) voltar("/projetos/novo", { erro: e.message });
    throw e;
  }
  redirect(rota(id));
}

export async function atualizarProjeto(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const ini = textoOuNull(fd, "inicioPrevisto");
    const fim = textoOuNull(fd, "fimPrevisto");
    if (ini && fim && fim <= ini) throw new ErroValidacao("A data de fim tem de ser posterior à de início.");
    const novo = {
      nome: obrigatorio(fd, "nome", "Nome"),
      descricao: textoOuNull(fd, "descricao"),
      programaId: textoOuNull(fd, "programaId"),
      metodologia: enumOu(texto(fd, "metodologia"), METODOLOGIAS, "Metodologia inválida."),
      confidencial: fd.get("confidencial") === "on",
      inicioPrevisto: ini, fimPrevisto: fim,
      atualizadoEm: new Date(),
    };
    if (novo.programaId) {
      const [pr] = await db.select().from(schema.programas).where(eq(schema.programas.id, novo.programaId));
      if (!pr || pr.portfolioId !== c.projeto.portfolioId) throw new ErroValidacao("O programa tem de pertencer ao portfolio do projeto.");
    }
    await db.update(schema.projetos).set(novo).where(eq(schema.projetos.id, id));
    await auditar(db, c.u, { entidade: "projeto", entidadeId: id, projetoId: id, acao: "alterar", antes: c.projeto, depois: novo });
    return "Projeto atualizado.";
  });
}

export async function alterarEstadoProjeto(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id), async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "gerir_portfolio");
    const c = await contextoProjetoAcao(id, "ver_projeto");
    const acao = texto(fd, "acao");
    const atual = c.projeto.estado;
    const mapa: Record<string, { de: string[]; para: "suspenso" | "ativo" | "cancelado" }> = {
      suspender: { de: ["ativo"], para: "suspenso" },
      retomar: { de: ["suspenso"], para: "ativo" },
      cancelar: { de: ["ativo", "suspenso", "rascunho"], para: "cancelado" },
    };
    const t = mapa[acao];
    if (!t || !t.de.includes(atual)) throw new ErroValidacao("Transição de estado não permitida.");
    await db.update(schema.projetos).set({ estado: t.para, atualizadoEm: new Date() }).where(eq(schema.projetos.id, id));
    await auditar(db, u, { entidade: "projeto", entidadeId: id, projetoId: id, acao: `estado:${acao}`, antes: { estado: atual }, depois: { estado: t.para } });
    return `Projeto ${t.para}.`;
  });
}

export async function atualizarDatasFases(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "ciclo"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    for (const tipo of FASES) {
      const ini = textoOuNull(fd, `${tipo}_ini`);
      const fim = textoOuNull(fd, `${tipo}_fim`);
      if (ini && fim && fim < ini) throw new ErroValidacao(`${tipo}: a data de fim é anterior à de início.`);
      const f = await faseDoProjeto(id, tipo);
      await db.update(schema.fases).set({ inicioPrevisto: ini, fimPrevisto: fim, atualizadoEm: new Date() }).where(eq(schema.fases.id, f.id));
    }
    await auditar(db, c.u, { entidade: "fases", entidadeId: id, projetoId: id, acao: "alterar_datas", depois: Object.fromEntries(fd) });
    return "Datas das fases guardadas.";
  });
}

// ---------- Charter ----------
export async function guardarCharter(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "charter"), async () => {
    const c = await contextoProjetoAcao(id, "editar_charter");
    const [antes] = await db.select().from(schema.charters).where(eq(schema.charters.projetoId, id));
    const novo = {
      asIs: textoOuNull(fd, "asIs"), toBe: textoOuNull(fd, "toBe"), obstaculos: textoOuNull(fd, "obstaculos"),
      riscosPotenciais: textoOuNull(fd, "riscosPotenciais"), macroBeneficios: textoOuNull(fd, "macroBeneficios"),
    };
    await db.insert(schema.charters).values({ projetoId: id, ...novo })
      .onConflictDoUpdate({ target: schema.charters.projetoId, set: { ...novo, atualizadoEm: new Date() } });
    await auditar(db, c.u, { entidade: "charter", entidadeId: id, projetoId: id, acao: "alterar", antes, depois: novo });
    return "Project Charter guardado.";
  });
}

// ---------- Stakeholders e equipa ----------
export async function adicionarStakeholder(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "stakeholders"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const [s] = await db.insert(schema.stakeholders).values({
      projetoId: id, nome: obrigatorio(fd, "nome", "Nome"), organizacao: textoOuNull(fd, "organizacao"),
      tipo: obrigatorio(fd, "tipo", "Tipo"), poder: inteiro(fd, "poder", 1, 5), interesse: inteiro(fd, "interesse", 1, 5),
      utilizadorId: textoOuNull(fd, "utilizadorId"),
    }).returning();
    await auditar(db, c.u, { entidade: "stakeholder", entidadeId: s.id, projetoId: id, acao: "criar", depois: s });
    return "Stakeholder adicionado.";
  });
}

export async function removerStakeholder(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "stakeholders"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const sid = texto(fd, "id");
    const [antes] = await db.delete(schema.stakeholders).where(and(eq(schema.stakeholders.id, sid), eq(schema.stakeholders.projetoId, id))).returning();
    await auditar(db, c.u, { entidade: "stakeholder", entidadeId: sid, projetoId: id, acao: "eliminar", antes });
    return "Stakeholder removido.";
  });
}

const PAPEIS_PROJ = ["gestor", "owner", "sponsor", "membro", "steering"] as const;

export async function adicionarMembro(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "equipa"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const papel = enumOu(texto(fd, "papel"), PAPEIS_PROJ, "Papel inválido.");
    const utilizadorId = obrigatorio(fd, "utilizadorId", "Utilizador");
    if (papel === "gestor" && !(c.u.papelGlobal === "admin" || c.u.papelGlobal === "pmo")) {
      throw new ErroValidacao("Só o PMO pode atribuir o papel de Gestor de Projeto.");
    }
    await db.insert(schema.membrosProjeto).values({ projetoId: id, utilizadorId, papel }).onConflictDoNothing();
    await auditar(db, c.u, { entidade: "membro", entidadeId: utilizadorId, projetoId: id, acao: "criar", depois: { papel } });
    await notificar(db, [utilizadorId], `Foi adicionado(a) ao projeto ${c.projeto.codigo} com o papel ${papel}.`, rota(id));
    return "Membro adicionado.";
  });
}

export async function removerMembro(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "equipa"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const mid = texto(fd, "id");
    const [m] = await db.select().from(schema.membrosProjeto).where(and(eq(schema.membrosProjeto.id, mid), eq(schema.membrosProjeto.projetoId, id)));
    if (!m) throw new ErroValidacao("Membro não encontrado.");
    if (m.papel === "gestor" && !(c.u.papelGlobal === "admin" || c.u.papelGlobal === "pmo")) throw new ErroValidacao("Só o PMO pode retirar o Gestor de Projeto.");
    await db.delete(schema.membrosProjeto).where(eq(schema.membrosProjeto.id, mid));
    await auditar(db, c.u, { entidade: "membro", entidadeId: m.utilizadorId, projetoId: id, acao: "eliminar", antes: m });
    return "Membro removido.";
  });
}

// ---------- RACI ----------
export async function adicionarAtividadeRaci(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "raci"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const [{ m }] = await db.select({ m: max(schema.atividadesRaci.ordem) }).from(schema.atividadesRaci).where(eq(schema.atividadesRaci.projetoId, id));
    const f = texto(fd, "fase");
    const fase = f ? enumOu(f, FASES, "Fase inválida.") : null;
    const [a] = await db.insert(schema.atividadesRaci).values({ projetoId: id, descricao: obrigatorio(fd, "descricao", "Atividade"), ordem: (m ?? 0) + 1, fase }).returning();
    await auditar(db, c.u, { entidade: "raci_atividade", entidadeId: a.id, projetoId: id, acao: "criar", depois: a });
  });
}

export async function removerAtividadeRaci(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "raci"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const aid = texto(fd, "id");
    const [antes] = await db.delete(schema.atividadesRaci).where(and(eq(schema.atividadesRaci.id, aid), eq(schema.atividadesRaci.projetoId, id))).returning();
    await auditar(db, c.u, { entidade: "raci_atividade", entidadeId: aid, projetoId: id, acao: "eliminar", antes });
  });
}

/** Guarda a matriz RACI inteira. Campos: raci:<atividadeId>:<stakeholderId> = R|A|C|I|"" */
export async function guardarRaci(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "raci"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const atividades = await db.select().from(schema.atividadesRaci).where(eq(schema.atividadesRaci.projetoId, id));
    const sts = await db.select({ id: schema.stakeholders.id }).from(schema.stakeholders).where(eq(schema.stakeholders.projetoId, id));
    const validosA = new Set(atividades.map((a) => a.id));
    const validosS = new Set(sts.map((s) => s.id));
    const linhas: { atividadeId: string; stakeholderId: string; letra: LetraRaci }[] = [];
    for (const [k, v] of fd.entries()) {
      if (!k.startsWith("raci:") || !v) continue;
      const [, aid, sid] = k.split(":");
      if (!validosA.has(aid) || !validosS.has(sid)) continue;
      const letra = enumOu(String(v), ["R", "A", "C", "I"] as const, "Letra RACI inválida.");
      const outras = linhas.filter((l) => l.atividadeId === aid).map((l) => l.letra);
      if (!podeAtribuirLetra(outras, letra)) {
        const nome = atividades.find((a) => a.id === aid)?.descricao;
        throw new ErroValidacao(`"${nome}": só pode existir um Accountable (A) por atividade.`);
      }
      linhas.push({ atividadeId: aid, stakeholderId: sid, letra });
    }
    // V3.2 · fase de cada atividade (campo fase:<atividadeId>), para agrupar a matriz
    const fases = new Map<string, (typeof FASES)[number] | null>();
    for (const a of atividades) {
      if (!fd.has(`fase:${a.id}`)) continue;
      const f = texto(fd, `fase:${a.id}`);
      fases.set(a.id, f ? enumOu(f, FASES, "Fase inválida.") : null);
    }
    await db.transaction(async (tx) => {
      for (const [aid, fase] of fases) {
        if ((atividades.find((a) => a.id === aid)?.fase ?? null) !== fase) await tx.update(schema.atividadesRaci).set({ fase, atualizadoEm: new Date() }).where(eq(schema.atividadesRaci.id, aid));
      }
      if (atividades.length) await tx.delete(schema.atribuicoesRaci).where(inArray(schema.atribuicoesRaci.atividadeId, [...validosA]));
      if (linhas.length) await tx.insert(schema.atribuicoesRaci).values(linhas);
      await auditar(tx, c.u, { entidade: "raci", entidadeId: id, projetoId: id, acao: "alterar", depois: { linhas, fases: Object.fromEntries(fases) } });
    });
    return "Matriz RACI guardada.";
  });
}

// ---------- Checklist e gates ----------
export async function marcarItemChecklist(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "ciclo"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const itemId = texto(fd, "itemId");
    const completo = texto(fd, "completo") === "1";
    const [item] = await db.select({ i: schema.itensChecklist, projetoId: schema.fases.projetoId })
      .from(schema.itensChecklist).innerJoin(schema.fases, eq(schema.itensChecklist.faseId, schema.fases.id))
      .where(eq(schema.itensChecklist.id, itemId));
    if (!item || item.projetoId !== id) throw new ErroValidacao("Item não encontrado.");
    if (item.i.chave && CHAVES_AUTO.includes(item.i.chave)) throw new ErroValidacao("Este item é verificado automaticamente.");
    await db.update(schema.itensChecklist).set({ completoManual: completo, completadoPor: completo ? c.u.id : null, atualizadoEm: new Date() }).where(eq(schema.itensChecklist.id, itemId));
    await auditar(db, c.u, { entidade: "checklist", entidadeId: itemId, projetoId: id, acao: completo ? "completar" : "reabrir", depois: { descricao: item.i.descricao } });
  });
}

async function destinatariosAprovacao(projetoId: string, papeis: string[]) {
  const ids: string[] = [];
  if (papeis.includes("pmo")) {
    const pmo = await db.select({ id: schema.utilizadores.id }).from(schema.utilizadores)
      .where(and(eq(schema.utilizadores.papelGlobal, "pmo"), eq(schema.utilizadores.ativo, true)));
    ids.push(...pmo.map((x) => x.id));
  }
  if (papeis.includes("sponsor")) {
    const sp = await db.select({ id: schema.membrosProjeto.utilizadorId }).from(schema.membrosProjeto)
      .where(and(eq(schema.membrosProjeto.projetoId, projetoId), eq(schema.membrosProjeto.papel, "sponsor")));
    ids.push(...sp.map((x) => x.id));
  }
  return ids;
}

export async function pedirGate(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "ciclo"), async () => {
    const c = await contextoProjetoAcao(id, "pedir_gate");
    if (["cancelado", "encerrado", "suspenso"].includes(c.projeto.estado)) throw new ErroValidacao(`Projeto ${c.projeto.estado}: não é possível pedir aprovação.`);
    const fase = await faseDoProjeto(id, c.projeto.faseAtual);
    const [gate] = await db.select().from(schema.gates).where(eq(schema.gates.faseId, fase.id));
    if (!["nao_iniciado", "rejeitado"].includes(gate.estado)) throw new ErroValidacao("O gate desta fase já foi pedido ou decidido.");
    const itens = await estadoChecklist(fase.id, id);
    const falta = itens.filter((i) => i.obrigatorio && !i.completo);
    if (falta.length) throw new ErroValidacao(`Faltam artefactos obrigatórios: ${falta.map((f) => f.descricao).join("; ")}.`);
    if (gate.aprovadoresPapeis.includes("sponsor")) {
      const sp = await destinatariosAprovacao(id, ["sponsor"]);
      if (!sp.length) throw new ErroValidacao("Este gate exige aprovação do Sponsor, mas o projeto não tem Sponsor na equipa.");
    }
    await db.update(schema.gates).set({ estado: "pendente", ronda: gate.ronda + 1, pedidoEm: new Date(), pedidoPor: c.u.id, atualizadoEm: new Date() }).where(eq(schema.gates.id, gate.id));
    if (c.projeto.estado === "rascunho") await db.update(schema.projetos).set({ estado: "ativo" }).where(eq(schema.projetos.id, id));
    await auditar(db, c.u, { entidade: "gate", entidadeId: gate.id, projetoId: id, acao: "pedir", depois: { fase: c.projeto.faseAtual, ronda: gate.ronda + 1 } });
    await notificar(db, await destinatariosAprovacao(id, gate.aprovadoresPapeis),
      `${c.projeto.codigo} · ${NOMES_GATE[c.projeto.faseAtual]}: aprovação pedida.`, rota(id, "ciclo"));
    return "Aprovação do gate pedida.";
  });
}

export async function decidirGate(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "ciclo"), async () => {
    const c = await contextoProjetoAcao(id, "ver_projeto");
    const papel = texto(fd, "papel");
    const decisao = enumOu(texto(fd, "decisao"), ["aprovado", "aprovado_condicoes", "rejeitado"] as const, "Decisão inválida.");
    const comentario = textoOuNull(fd, "comentario");
    if (decisao !== "aprovado" && !comentario) throw new ErroValidacao("Indique o motivo ou as condições no comentário.");
    if (!c.papeisAprovacao.includes(papel)) throw new ErroPermissao("Não é aprovador deste gate com esse papel.");
    const fase = await faseDoProjeto(id, c.projeto.faseAtual);
    const [gate] = await db.select().from(schema.gates).where(eq(schema.gates.faseId, fase.id));
    if (gate.estado !== "pendente") throw new ErroValidacao("O gate não está pendente.");
    if (!gate.aprovadoresPapeis.includes(papel)) throw new ErroPermissao("Esse papel não aprova este gate.");

    const mensagem = await db.transaction(async (tx) => {
      const ja = await tx.select().from(schema.decisoesGate)
        .where(and(eq(schema.decisoesGate.gateId, gate.id), eq(schema.decisoesGate.ronda, gate.ronda)));
      if (ja.some((d) => d.papel === papel)) throw new ErroValidacao("Esse papel já decidiu nesta ronda.");
      await tx.insert(schema.decisoesGate).values({ gateId: gate.id, ronda: gate.ronda, papel, aprovadorId: c.u.id, decisao, comentario });
      const todas = [...ja.map((d) => ({ papel: d.papel, decisao: d.decisao as Decisao })), { papel, decisao }];
      const r = resultadoGate(gate.aprovadoresPapeis, todas);
      await auditar(tx, c.u, { entidade: "gate", entidadeId: gate.id, projetoId: id, acao: "decidir", depois: { papel, decisao, comentario, resultado: r } });
      const [gestor] = await tx.select({ id: schema.membrosProjeto.utilizadorId }).from(schema.membrosProjeto)
        .where(and(eq(schema.membrosProjeto.projetoId, id), eq(schema.membrosProjeto.papel, "gestor")));
      if (r === "pendente") return "Decisão registada. Aguarda os restantes aprovadores.";
      await tx.update(schema.gates).set({ estado: r, atualizadoEm: new Date() }).where(eq(schema.gates.id, gate.id));
      if (r === "rejeitado") {
        if (gestor) await notificar(tx, [gestor.id], `${c.projeto.codigo}: gate de ${c.projeto.faseAtual} rejeitado.`, rota(id, "ciclo"));
        return "Gate rejeitado.";
      }
      // Aprovado: fecha fase, abre a seguinte
      const d = hoje();
      await tx.update(schema.fases).set({ fimReal: d, inicioReal: fase.inicioReal ?? d }).where(eq(schema.fases.id, fase.id));
      const seguinte = faseSeguinte(c.projeto.faseAtual as Fase);
      if (seguinte) {
        const [fs] = await tx.select().from(schema.fases).where(and(eq(schema.fases.projetoId, id), eq(schema.fases.tipo, seguinte)));
        await tx.update(schema.fases).set({ inicioReal: d }).where(eq(schema.fases.id, fs.id));
        await tx.update(schema.projetos).set({ faseAtual: seguinte, estado: "ativo", atualizadoEm: new Date() }).where(eq(schema.projetos.id, id));
      } else {
        await tx.update(schema.projetos).set({ estado: "encerrado", atualizadoEm: new Date() }).where(eq(schema.projetos.id, id));
      }
      if (r === "aprovado_condicoes") {
        const conds = todas.length ? (await tx.select().from(schema.decisoesGate)
          .where(and(eq(schema.decisoesGate.gateId, gate.id), eq(schema.decisoesGate.ronda, gate.ronda), eq(schema.decisoesGate.decisao, "aprovado_condicoes")))) : [];
        if (conds.length) {
          await tx.insert(schema.registos).values(conds.map((x) => ({
            projetoId: id, tipo: "acao" as const, descricao: `Condição do gate ${c.projeto.faseAtual}: ${x.comentario}`,
            responsavelId: gestor?.id ?? null,
          })));
        }
      }
      if (gestor) await notificar(tx, [gestor.id], `${c.projeto.codigo}: gate de ${c.projeto.faseAtual} aprovado${seguinte ? `; fase ${seguinte} iniciada` : "; projeto encerrado"}.`, rota(id, "ciclo"));
      return seguinte ? `Gate aprovado. O projeto passou para ${seguinte}.` : "Gate aprovado. Projeto encerrado.";
    });
    return mensagem;
  });
}

// ---------- PDS ----------
const esquemaPds = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  porque: z.string().optional(), quem: z.string().optional(), como: z.string().optional(),
  feito: z.string().optional(), proximosPassos: z.string().optional(),
  ragGlobal: z.enum(RAGS), ragAmbito: z.enum(RAGS), ragPrazo: z.enum(RAGS), ragCusto: z.enum(RAGS),
});

export async function criarPds(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "pds"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const r = esquemaPds.safeParse(Object.fromEntries(fd));
    if (!r.success) throw new ErroValidacao("Preencha a data e todos os estados RAG.");
    const submetido = texto(fd, "submeter") === "1";
    const [p] = await db.insert(schema.pds).values({ projetoId: id, ...r.data, submetido, autorId: c.u.id }).returning();
    if (submetido) await db.update(schema.projetos).set({ rag: r.data.ragGlobal, atualizadoEm: new Date() }).where(eq(schema.projetos.id, id));
    await auditar(db, c.u, { entidade: "pds", entidadeId: p.id, projetoId: id, acao: submetido ? "submeter" : "criar_rascunho", depois: p });
    return submetido ? "PDS submetido. O RAG do projeto foi atualizado." : "Rascunho de PDS guardado.";
  });
}

export async function submeterPds(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "pds"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const pid = texto(fd, "id");
    const [p] = await db.update(schema.pds).set({ submetido: true, atualizadoEm: new Date() })
      .where(and(eq(schema.pds.id, pid), eq(schema.pds.projetoId, id), eq(schema.pds.submetido, false))).returning();
    if (!p) throw new ErroValidacao("PDS não encontrado ou já submetido.");
    // RAG do projeto = RAG do PDS submetido mais recente (por data)
    const [ultimo] = await db.select().from(schema.pds).where(and(eq(schema.pds.projetoId, id), eq(schema.pds.submetido, true))).orderBy(desc(schema.pds.data), desc(schema.pds.criadoEm)).limit(1);
    await db.update(schema.projetos).set({ rag: ultimo.ragGlobal }).where(eq(schema.projetos.id, id));
    await auditar(db, c.u, { entidade: "pds", entidadeId: pid, projetoId: id, acao: "submeter" });
    return "PDS submetido.";
  });
}

// ---------- Riscos ----------
export async function adicionarRisco(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "riscos"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const [r] = await db.insert(schema.riscos).values({
      projetoId: id, descricao: obrigatorio(fd, "descricao", "Descrição"),
      probabilidade: inteiro(fd, "probabilidade", 1, 5), impacto: inteiro(fd, "impacto", 1, 5),
      mitigacao: textoOuNull(fd, "mitigacao"), responsavel: textoOuNull(fd, "responsavel"),
    }).returning();
    await auditar(db, c.u, { entidade: "risco", entidadeId: r.id, projetoId: id, acao: "criar", depois: r });
    return "Risco registado.";
  });
}

export async function atualizarRisco(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "riscos"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const rid = texto(fd, "id");
    const novo = {
      probabilidade: inteiro(fd, "probabilidade", 1, 5), impacto: inteiro(fd, "impacto", 1, 5),
      estado: enumOu(texto(fd, "estado"), ["aberto", "em_curso", "fechado"] as const, "Estado inválido."),
      atualizadoEm: new Date(),
    };
    const [antes] = await db.select().from(schema.riscos).where(and(eq(schema.riscos.id, rid), eq(schema.riscos.projetoId, id)));
    if (!antes) throw new ErroValidacao("Risco não encontrado.");
    await db.update(schema.riscos).set(novo).where(eq(schema.riscos.id, rid));
    await auditar(db, c.u, { entidade: "risco", entidadeId: rid, projetoId: id, acao: "alterar", antes, depois: novo });
    return "Risco atualizado.";
  });
}

// ---------- Issues, decisões e ações ----------
export async function adicionarRegisto(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(rota(id, "registos"), async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const tipo = enumOu(texto(fd, "tipo"), ["issue", "decisao", "acao"] as const, "Tipo inválido.");
    const responsavelId = textoOuNull(fd, "responsavelId");
    if (responsavelId) {
      const [m] = await db.select({ id: schema.membrosProjeto.id }).from(schema.membrosProjeto)
        .where(and(eq(schema.membrosProjeto.projetoId, id), eq(schema.membrosProjeto.utilizadorId, responsavelId))).limit(1);
      if (!m) throw new ErroValidacao("O responsável tem de pertencer à equipa do projeto.");
    }
    const [r] = await db.insert(schema.registos).values({
      projetoId: id, tipo, descricao: obrigatorio(fd, "descricao", "Descrição"),
      responsavelId, dataLimite: textoOuNull(fd, "dataLimite"),
      estado: tipo === "decisao" ? "fechado" : "aberto", fechadoEm: tipo === "decisao" ? new Date() : null,
    }).returning();
    await auditar(db, c.u, { entidade: "registo", entidadeId: r.id, projetoId: id, acao: "criar", depois: r });
    if (responsavelId && tipo === "acao") await notificar(db, [responsavelId], `${c.projeto.codigo}: nova ação atribuída: ${r.descricao}`, rota(id, "registos"));
    return "Registo adicionado.";
  });
}

/** Gestor/PMO alteram qualquer registo; um membro altera o estado das ações que lhe estão atribuídas. */
export async function alterarEstadoRegisto(fd: FormData) {
  const id = texto(fd, "projetoId");
  const v = texto(fd, "voltar");
  const voltarPara = v === "acoes" ? "/acoes" : v === "trabalho" ? "/trabalho" : rota(id, "registos");
  await executar(voltarPara, async () => {
    const c = await contextoProjetoAcao(id, "ver_projeto");
    const rid = texto(fd, "id");
    const estado = enumOu(texto(fd, "estado"), ["aberto", "em_curso", "fechado"] as const, "Estado inválido.");
    const [r] = await db.select().from(schema.registos).where(and(eq(schema.registos.id, rid), eq(schema.registos.projetoId, id)));
    if (!r) throw new ErroValidacao("Registo não encontrado.");
    const proprio = r.tipo === "acao" && r.responsavelId === c.u.id && c.u.papelGlobal !== "leitor";
    if (!c.pode("editar_projeto") && !proprio) throw new ErroPermissao();
    await db.update(schema.registos).set({ estado, fechadoEm: estado === "fechado" ? new Date() : null, atualizadoEm: new Date() }).where(eq(schema.registos.id, rid));
    await auditar(db, c.u, { entidade: "registo", entidadeId: rid, projetoId: id, acao: "alterar_estado", antes: { estado: r.estado }, depois: { estado } });
    return "Estado atualizado.";
  });
}

// ---------- Notificações ----------
export async function marcarNotificacoesLidas() {
  const u = await exigirUtilizador();
  await db.update(schema.notificacoes).set({ lida: true }).where(eq(schema.notificacoes.utilizadorId, u.id));
  voltar("/notificacoes");
}
