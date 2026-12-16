import "server-only";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { pdsEmAtraso, severidade, dataISO } from "./dominio";
import { calcularSaude, lacunasDados, type Saude, type TarefaSaude } from "./saude";
import { lerLimiares } from "./configuracao";

type Projeto = typeof schema.projetos.$inferSelect;
interface Snap { tarefas?: { fim: string | null }[] }

export interface SaudeProjeto {
  saude: Saude;
  lacunas: string[];
  /** Números de base para os painéis do portfolio. */
  base: { riscoMax: number; acoesVencidas: number; orcamento: number | null; real: number; previsao: number | null };
}

/** Calcula a saúde de vários projetos com um número fixo de consultas (não uma por projeto). */
export async function carregarSaude(projetos: Projeto[]): Promise<Map<string, SaudeProjeto>> {
  const out = new Map<string, SaudeProjeto>();
  const ids = projetos.map((p) => p.id);
  if (!ids.length) return out;
  const hoje = dataISO(new Date());
  const [limiares, tarefas, baselines, custos, orcs, riscos, acoes, crs, pds, exec, gestores] = await Promise.all([
    lerLimiares(),
    db.select({ projetoId: schema.tarefas.projetoId, id: schema.tarefas.id, paiId: schema.tarefas.paiId, inicio: schema.tarefas.inicio, fim: schema.tarefas.fim, progresso: schema.tarefas.progresso, esforcoHoras: schema.tarefas.esforcoHoras })
      .from(schema.tarefas).where(inArray(schema.tarefas.projetoId, ids)),
    db.select({ projetoId: schema.baselines.projetoId, snapshot: schema.baselines.snapshot }).from(schema.baselines)
      .where(and(inArray(schema.baselines.projetoId, ids), eq(schema.baselines.ativa, true))),
    db.select({ projetoId: schema.linhasCusto.projetoId, orcado: sql<string>`sum(${schema.linhasCusto.orcado})`, previsao: sql<string>`sum(${schema.linhasCusto.previsao})`, real: sql<string>`sum(${schema.linhasCusto.real})`, n: sql<number>`count(*)::int` })
      .from(schema.linhasCusto).where(inArray(schema.linhasCusto.projetoId, ids)).groupBy(schema.linhasCusto.projetoId),
    db.select().from(schema.orcamentos).where(inArray(schema.orcamentos.projetoId, ids)),
    db.select({ projetoId: schema.riscos.projetoId, p: schema.riscos.probabilidade, i: schema.riscos.impacto }).from(schema.riscos)
      .where(and(inArray(schema.riscos.projetoId, ids), ne(schema.riscos.estado, "fechado"))),
    db.select({ projetoId: schema.registos.projetoId, n: sql<number>`count(*)::int` }).from(schema.registos)
      .where(and(inArray(schema.registos.projetoId, ids), eq(schema.registos.tipo, "acao"), ne(schema.registos.estado, "fechado"), sql`${schema.registos.dataLimite} < current_date`))
      .groupBy(schema.registos.projetoId),
    db.select({ projetoId: schema.changeRequests.projetoId, n: sql<number>`count(*)::int` }).from(schema.changeRequests)
      .where(and(inArray(schema.changeRequests.projetoId, ids), inArray(schema.changeRequests.estado, ["registado", "em_analise"])))
      .groupBy(schema.changeRequests.projetoId),
    db.select({ projetoId: schema.pds.projetoId, ultimo: sql<string>`max(${schema.pds.data})` }).from(schema.pds)
      .where(and(inArray(schema.pds.projetoId, ids), eq(schema.pds.submetido, true))).groupBy(schema.pds.projetoId),
    db.select({ projetoId: schema.fases.projetoId, inicioReal: schema.fases.inicioReal }).from(schema.fases)
      .where(and(inArray(schema.fases.projetoId, ids), eq(schema.fases.tipo, "EXECUTE"))),
    db.select({ projetoId: schema.membrosProjeto.projetoId }).from(schema.membrosProjeto)
      .where(and(inArray(schema.membrosProjeto.projetoId, ids), eq(schema.membrosProjeto.papel, "gestor"))),
  ]);
  for (const p of projetos) {
    const ts: TarefaSaude[] = tarefas.filter((t) => t.projetoId === p.id);
    const snap = baselines.find((b) => b.projetoId === p.id)?.snapshot as Snap | undefined;
    const fimBaseline = snap?.tarefas?.reduce<string | null>((m, t) => (t.fim && (!m || t.fim > m) ? t.fim : m), null) ?? null;
    const c = custos.find((x) => x.projetoId === p.id);
    const o = orcs.find((x) => x.projetoId === p.id);
    const ref = o?.aprovado && o.valorAprovado ? Number(o.valorAprovado) : c ? Number(c.orcado) : null;
    const ultimoPds = pds.find((x) => x.projetoId === p.id)?.ultimo ?? null;
    const iniExec = exec.find((x) => x.projetoId === p.id)?.inicioReal ?? null;
    const atrasoPds = ["EXECUTE", "DELIVER"].includes(p.faseAtual) && p.estado === "ativo"
      && pdsEmAtraso(ultimoPds ? new Date(ultimoPds) : null, new Date(), iniExec ? new Date(iniExec) : null);
    const sev = riscos.filter((r) => r.projetoId === p.id).map((r) => severidade(r.p, r.i));
    const vencidas = acoes.find((x) => x.projetoId === p.id)?.n ?? 0;
    const saude = calcularSaude({
      hoje, estado: p.estado, fimPrevisto: p.fimPrevisto, tarefas: ts, fimBaseline,
      custoReferencia: ref, custoPrevisao: c ? Number(c.previsao) : null,
      riscosSeveridade: sev,
      acoesVencidas: vencidas,
      crPendentes: crs.find((x) => x.projetoId === p.id)?.n ?? 0,
      pdsEmAtraso: atrasoPds,
    }, limiares);
    const lacunas = lacunasDados({
      fase: p.faseAtual, temGestor: gestores.some((g) => g.projetoId === p.id), temDatas: !!(p.inicioPrevisto && p.fimPrevisto),
      temWbs: ts.length > 0, temBaseline: !!snap, temOrcamento: !!(o?.aprovado || c?.n), temPds: !!ultimoPds,
    });
    out.set(p.id, {
      saude, lacunas,
      base: { riscoMax: sev.length ? Math.max(...sev) : 0, acoesVencidas: vencidas, orcamento: ref, real: c ? Number(c.real) : 0, previsao: c ? Number(c.previsao) : null },
    });
  }
  return out;
}

export async function saudeDoProjeto(p: Projeto): Promise<SaudeProjeto> {
  return (await carregarSaude([p])).get(p.id)!;
}
