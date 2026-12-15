// Operações de dados sem dependências de Next.js (usadas pela app e pelo seed).
import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { FASES, type Fase, aprovadoresPorDefeito, formatarCodigo, distribuirFases } from "./dominio";
import type { PapelProjeto } from "./permissoes";

type Utilizador = typeof schema.utilizadores.$inferSelect;
export type Executor = typeof db | Tx;

export async function auditar(
  ex: Executor,
  u: Utilizador | null,
  dados: { entidade: string; entidadeId: string; projetoId?: string | null; acao: string; antes?: unknown; depois?: unknown },
) {
  await ex.insert(schema.registoAuditoria).values({
    entidade: dados.entidade,
    entidadeId: dados.entidadeId,
    projetoId: dados.projetoId ?? null,
    acao: dados.acao,
    antes: dados.antes ?? null,
    depois: dados.depois ?? null,
    utilizadorId: u?.id ?? null,
  });
}

// ---------- Criação de projeto ----------
export async function proximoNumero(tx: Tx): Promise<number> {
  const [linha] = await tx
    .insert(schema.sequencias)
    .values({ nome: "projeto", valor: 1 })
    .onConflictDoUpdate({ target: schema.sequencias.nome, set: { valor: sql`${schema.sequencias.valor} + 1` } })
    .returning({ valor: schema.sequencias.valor });
  return linha.valor;
}

export interface NovoProjeto {
  nome: string;
  descricao?: string | null;
  portfolioId: string;
  programaId?: string | null;
  metodologia: "waterfall" | "scrum" | "kanban";
  confidencial: boolean;
  inicioPrevisto?: string | null;
  fimPrevisto?: string | null;
  gestorId?: string | null;
  ownerId?: string | null;
  sponsorId?: string | null;
}

export async function criarProjeto(u: Utilizador, d: NovoProjeto) {
  return db.transaction(async (tx) => {
    const numero = await proximoNumero(tx);
    const [p] = await tx.insert(schema.projetos).values({
      numero,
      codigo: formatarCodigo(numero),
      nome: d.nome,
      descricao: d.descricao ?? null,
      portfolioId: d.portfolioId,
      programaId: d.programaId || null,
      metodologia: d.metodologia,
      confidencial: d.confidencial,
      inicioPrevisto: d.inicioPrevisto || null,
      fimPrevisto: d.fimPrevisto || null,
    }).returning();

    const datas = d.inicioPrevisto && d.fimPrevisto && d.fimPrevisto > d.inicioPrevisto
      ? distribuirFases(d.inicioPrevisto, d.fimPrevisto) : null;
    const modelo = await tx.select().from(schema.modeloChecklist)
      .where(eq(schema.modeloChecklist.ativo, true)).orderBy(asc(schema.modeloChecklist.ordem));

    for (const [i, tipo] of FASES.entries()) {
      const [f] = await tx.insert(schema.fases).values({
        projetoId: p.id, tipo, ordem: i + 1,
        inicioPrevisto: datas?.[i].inicio ?? null,
        fimPrevisto: datas?.[i].fim ?? null,
        inicioReal: null,
      }).returning();
      await tx.insert(schema.gates).values({ faseId: f.id, aprovadoresPapeis: aprovadoresPorDefeito(tipo) });
      const itens = modelo.filter((m) => m.fase === tipo);
      if (itens.length) {
        await tx.insert(schema.itensChecklist).values(itens.map((m) => ({
          faseId: f.id, chave: m.chave, descricao: m.descricao, obrigatorio: m.obrigatorio, ordem: m.ordem,
        })));
      }
    }
    await tx.insert(schema.charters).values({ projetoId: p.id });

    const membros: { utilizadorId: string; papel: PapelProjeto }[] = [];
    if (d.gestorId) membros.push({ utilizadorId: d.gestorId, papel: "gestor" });
    if (d.ownerId) membros.push({ utilizadorId: d.ownerId, papel: "owner" });
    if (d.sponsorId) membros.push({ utilizadorId: d.sponsorId, papel: "sponsor" });
    if (membros.length) await tx.insert(schema.membrosProjeto).values(membros.map((m) => ({ ...m, projetoId: p.id })));

    await auditar(tx, u, { entidade: "projeto", entidadeId: p.id, projetoId: p.id, acao: "criar", depois: p });
    return p;
  });
}

export async function faseDoProjeto(projetoId: string, tipo: Fase) {
  const [f] = await db.select().from(schema.fases).where(and(eq(schema.fases.projetoId, projetoId), eq(schema.fases.tipo, tipo)));
  return f;
}

export async function notificar(ex: Executor, utilizadorIds: string[], mensagem: string, ligacao?: string) {
  const unicos = [...new Set(utilizadorIds)];
  if (unicos.length) await ex.insert(schema.notificacoes).values(unicos.map((utilizadorId) => ({ utilizadorId, mensagem, ligacao })));
}
