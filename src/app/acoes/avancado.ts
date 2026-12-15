"use server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { auditar, contextoProjetoAcao, ErroPermissao, exigirGlobal, notificar } from "@/lib/servico";
import { executar, ErroValidacao, inteiro, obrigatorio, texto, textoOuNull } from "@/lib/acao";

// ---------- Cenários what-if (Admin/PMO: envolvem orçamento) ----------
export async function criarCenario(fd: FormData) {
  await executar("/cenarios", async () => {
    const u = await exigirUtilizador(); exigirGlobal(u, "gerir_portfolio");
    const [c] = await db.insert(schema.cenarios).values({ nome: obrigatorio(fd, "nome", "Nome"), descricao: textoOuNull(fd, "descricao"), criadoPor: u.id }).returning();
    await auditar(db, u, { entidade: "cenario", entidadeId: c.id, acao: "criar", depois: c });
    return "Cenário criado.";
  });
}

export async function guardarDecisoesCenario(fd: FormData) {
  const cid = texto(fd, "cenarioId");
  await executar(`/cenarios/${cid}`, async () => {
    const u = await exigirUtilizador(); exigirGlobal(u, "gerir_portfolio");
    const [c] = await db.select().from(schema.cenarios).where(eq(schema.cenarios.id, cid)).limit(1);
    if (!c) throw new ErroValidacao("Cenário não encontrado.");
    const ids = fd.getAll("projetoId").map(String);
    await db.transaction(async (tx) => {
      for (const pid of ids) {
        const decisao = texto(fd, `d_${pid}`) as "manter" | "adiar" | "cancelar";
        if (!["manter", "adiar", "cancelar"].includes(decisao)) throw new ErroValidacao("Decisão inválida.");
        const dias = decisao === "adiar" ? inteiro(fd, `dias_${pid}`, 1, 1095) : 0;
        await tx.insert(schema.cenarioDecisoes).values({ cenarioId: cid, projetoId: pid, decisao, dias })
          .onConflictDoUpdate({ target: [schema.cenarioDecisoes.cenarioId, schema.cenarioDecisoes.projetoId], set: { decisao, dias } });
      }
      await tx.update(schema.cenarios).set({ atualizadoEm: new Date() }).where(eq(schema.cenarios.id, cid));
    });
    await auditar(db, u, { entidade: "cenario", entidadeId: cid, acao: "alterar" });
    return "Cenário recalculado.";
  });
}

export async function eliminarCenario(fd: FormData) {
  await executar("/cenarios", async () => {
    const u = await exigirUtilizador(); exigirGlobal(u, "gerir_portfolio");
    const cid = texto(fd, "id");
    await db.delete(schema.cenarios).where(eq(schema.cenarios.id, cid));
    await auditar(db, u, { entidade: "cenario", entidadeId: cid, acao: "eliminar" });
    return "Cenário eliminado.";
  });
}

// ---------- Janelas críticas: pedido pelo projeto, confirmação pelo Responsável da equipa (ou PMO) ----------
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export async function pedirReserva(fd: FormData) {
  const id = texto(fd, "projetoId");
  await executar(`/projetos/${id}/alocacoes`, async () => {
    const c = await contextoProjetoAcao(id, "editar_projeto");
    const inicio = texto(fd, "inicio"), fim = texto(fd, "fim");
    if (!ISO.test(inicio) || !ISO.test(fim) || fim < inicio) throw new ErroValidacao("Datas inválidas.");
    const equipaId = obrigatorio(fd, "equipaId", "Equipa");
    const [e] = await db.select().from(schema.equipas).where(eq(schema.equipas.id, equipaId)).limit(1);
    if (!e) throw new ErroValidacao("Equipa inválida.");
    const recursoId = textoOuNull(fd, "recursoId");
    if (recursoId) {
      const [r] = await db.select({ equipaId: schema.recursos.equipaId }).from(schema.recursos).where(eq(schema.recursos.id, recursoId)).limit(1);
      if (r?.equipaId !== equipaId) throw new ErroValidacao("A pessoa não pertence à equipa escolhida.");
    }
    const [r] = await db.insert(schema.reservas).values({ projetoId: id, equipaId, recursoId, inicio, fim, motivo: obrigatorio(fd, "motivo", "Motivo"), pedidoPor: c.u.id }).returning();
    await auditar(db, c.u, { entidade: "reserva", entidadeId: r.id, projetoId: id, acao: "criar", depois: r });
    if (e.responsavelId) await notificar(db, [e.responsavelId], `${c.projeto.codigo}: pedido de reserva de janela crítica (${r.motivo})`, "/capacidade/janelas");
    return e.responsavelId ? "Pedido enviado ao Responsável da equipa." : "Pedido registado. A equipa não tem Responsável: o PMO confirma.";
  });
}

export async function decidirReserva(fd: FormData) {
  await executar("/capacidade/janelas", async () => {
    const u = await exigirUtilizador();
    const rid = texto(fd, "id");
    const [r] = await db.select({ r: schema.reservas, resp: schema.equipas.responsavelId, codigo: schema.projetos.codigo })
      .from(schema.reservas).innerJoin(schema.equipas, eq(schema.reservas.equipaId, schema.equipas.id))
      .innerJoin(schema.projetos, eq(schema.reservas.projetoId, schema.projetos.id)).where(eq(schema.reservas.id, rid)).limit(1);
    if (!r) throw new ErroValidacao("Pedido não encontrado.");
    if (r.resp !== u.id && u.papelGlobal !== "pmo" && u.papelGlobal !== "admin") throw new ErroPermissao("Só o Responsável da equipa ou o PMO podem decidir.");
    if (r.r.estado !== "pendente") throw new ErroValidacao("Este pedido já foi decidido.");
    const estado = texto(fd, "estado") as "confirmada" | "recusada";
    if (!["confirmada", "recusada"].includes(estado)) throw new ErroValidacao("Decisão inválida.");
    const comentario = textoOuNull(fd, "comentario");
    if (estado === "recusada" && !comentario) throw new ErroValidacao("Indique o motivo da recusa.");
    await db.update(schema.reservas).set({ estado, comentario, decididoPor: u.id, decididoEm: new Date(), atualizadoEm: new Date() })
      .where(and(eq(schema.reservas.id, rid), eq(schema.reservas.estado, "pendente")));
    await auditar(db, u, { entidade: "reserva", entidadeId: rid, projetoId: r.r.projetoId, acao: estado, depois: { comentario } });
    if (r.r.pedidoPor) await notificar(db, [r.r.pedidoPor], `${r.codigo}: janela crítica ${estado} (${r.r.motivo})`, `/projetos/${r.r.projetoId}/alocacoes`);
    return `Reserva ${estado}.`;
  });
}
