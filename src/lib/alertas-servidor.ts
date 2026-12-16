import "server-only";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { capacidadeHoras, dataISO, NOMES_GATE, pdsEmAtraso, periodos, procuraHoras, severidade, HORAS_SEMANA_PADRAO } from "./dominio";
import { gerarAlertas, REGRAS_ALERTA, type TipoAlerta } from "./alertas";
import { lerLimiares } from "./configuracao";

export const CHAVE_ALERTAS_ATIVOS = "alertas_ativos";
const CHAVE_ULTIMA = "alertas_ultima_execucao";

export async function lerAlertasAtivos(): Promise<Set<TipoAlerta>> {
  const [c] = await db.select().from(schema.configuracoes).where(eq(schema.configuracoes.chave, CHAVE_ALERTAS_ATIVOS));
  const todos = REGRAS_ALERTA.map((r) => r.tipo);
  if (!Array.isArray(c?.valor)) return new Set(todos);
  return new Set((c.valor as string[]).filter((x): x is TipoAlerta => todos.includes(x as TipoAlerta)));
}

/**
 * Corre os alertas uma vez por dia (a primeira visita do dia faz o trabalho depois de responder).
 * Com `forcar`, corre já. A deduplicação garante que repetir não cria alertas iguais.
 */
export async function executarAlertas(forcar = false): Promise<{ executou: boolean; criados: number }> {
  const hoje = dataISO(new Date());
  if (!forcar) {
    // Só um pedido por dia ganha esta atualização condicional.
    const r = await db.execute(sql`
      insert into configuracoes (chave, valor) values (${CHAVE_ULTIMA}, ${JSON.stringify(hoje)}::jsonb)
      on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()
      where configuracoes.valor <> excluded.valor
      returning chave`);
    if (!r.length) return { executou: false, criados: 0 };
  }
  const [ativos, limiares] = await Promise.all([lerAlertasAtivos(), lerLimiares()]);
  if (!ativos.size) return { executou: true, criados: 0 };

  const projetos = await db.select().from(schema.projetos)
    .where(and(eq(schema.projetos.arquivado, false), inArray(schema.projetos.estado, ["ativo", "rascunho"])));
  const ids = projetos.map((p) => p.id);
  const vazio = !ids.length;
  const [membros, pmo, gates, decisoes, acoes, tarefas, riscos, pds, exec] = await Promise.all([
    vazio ? [] : db.select().from(schema.membrosProjeto).where(inArray(schema.membrosProjeto.projetoId, ids)),
    db.select({ id: schema.utilizadores.id }).from(schema.utilizadores).where(and(eq(schema.utilizadores.papelGlobal, "pmo"), eq(schema.utilizadores.ativo, true))),
    vazio ? [] : db.select({ g: schema.gates, f: schema.fases }).from(schema.gates).innerJoin(schema.fases, eq(schema.gates.faseId, schema.fases.id))
      .where(and(inArray(schema.fases.projetoId, ids), eq(schema.gates.estado, "pendente"))),
    db.select().from(schema.decisoesGate),
    vazio ? [] : db.select().from(schema.registos).where(and(inArray(schema.registos.projetoId, ids), eq(schema.registos.tipo, "acao"), ne(schema.registos.estado, "fechado"))),
    vazio ? [] : db.select().from(schema.tarefas).where(inArray(schema.tarefas.projetoId, ids)),
    vazio ? [] : db.select().from(schema.riscos).where(and(inArray(schema.riscos.projetoId, ids), ne(schema.riscos.estado, "fechado"))),
    vazio ? [] : db.select({ projetoId: schema.pds.projetoId, ultimo: sql<string>`max(${schema.pds.data})` }).from(schema.pds)
      .where(and(inArray(schema.pds.projetoId, ids), eq(schema.pds.submetido, true))).groupBy(schema.pds.projetoId),
    vazio ? [] : db.select().from(schema.fases).where(and(inArray(schema.fases.projetoId, ids), eq(schema.fases.tipo, "EXECUTE"))),
  ]);
  const papel = (pid: string, pp: string) => membros.filter((m) => m.projetoId === pid && m.papel === pp).map((m) => m.utilizadorId);
  const pais = new Set(tarefas.map((t) => t.paiId).filter(Boolean));

  // Sobrealocação nas próximas 2 semanas, por pessoa
  const ps = periodos(hoje, 2, "semana");
  const [recursos, aus, alocs] = await Promise.all([
    db.select().from(schema.recursos).where(eq(schema.recursos.ativo, true)),
    db.select().from(schema.ausencias).where(and(sql`${schema.ausencias.inicio} <= ${ps[1].fim}`, sql`${schema.ausencias.fim} >= ${ps[0].inicio}`)),
    vazio ? [] : db.select().from(schema.alocacoes).where(and(inArray(schema.alocacoes.projetoId, ids), sql`${schema.alocacoes.inicio} <= ${ps[1].fim}`, sql`${schema.alocacoes.fim} >= ${ps[0].inicio}`)),
  ]);
  const sobre = recursos.flatMap((r) => ps.map((p) => {
    const cap = capacidadeHoras(r, aus, p);
    const pro = alocs.filter((a) => a.recursoId === r.id).reduce((t, a) => t + procuraHoras(a, Number(r.horasSemana ?? HORAS_SEMANA_PADRAO), aus, p), 0);
    const pct = cap > 0 ? Math.round((pro / cap) * 100) : null;
    return { recursoId: r.id, nome: r.nome, utilizadorId: r.utilizadorId, semana: p.inicio, pct, horas: Math.round(pro) };
  })).filter((s) => (s.pct === null ? s.horas > 0 : s.pct > 110));

  const alertas = gerarAlertas({
    hoje, ativos, pmo: pmo.map((x) => x.id), riscoCritico: limiares.riscoCritico,
    projetos: projetos.map((p) => {
      const u = pds.find((x) => x.projetoId === p.id)?.ultimo;
      const ini = exec.find((x) => x.projetoId === p.id)?.inicioReal;
      return {
        id: p.id, codigo: p.codigo, nome: p.nome, estado: p.estado, fase: p.faseAtual, fimPrevisto: p.fimPrevisto,
        gestores: papel(p.id, "gestor"), sponsors: papel(p.id, "sponsor"),
        pdsEmAtraso: ["EXECUTE", "DELIVER"].includes(p.faseAtual) && p.estado === "ativo" && pdsEmAtraso(u ? new Date(u) : null, new Date(), ini ? new Date(ini) : null),
      };
    }),
    gates: gates.map(({ g, f }) => ({
      id: g.id, projetoId: f.projetoId, ronda: g.ronda, pedidoEm: g.pedidoEm ? g.pedidoEm.toISOString() : null, aprovadoresPapeis: g.aprovadoresPapeis,
      papeisDecididos: decisoes.filter((d) => d.gateId === g.id && d.ronda === g.ronda).map((d) => d.papel), nome: NOMES_GATE[f.tipo].split(" · ")[0],
    })),
    acoes: acoes.map((a) => ({ id: a.id, projetoId: a.projetoId, descricao: a.descricao, responsavelId: a.responsavelId, dataLimite: a.dataLimite, estado: a.estado })),
    tarefas: tarefas.map((t) => ({ id: t.id, projetoId: t.projetoId, nome: t.nome, fim: t.fim, progresso: t.progresso, folha: !pais.has(t.id) })),
    riscos: riscos.map((r) => ({ id: r.id, projetoId: r.projetoId, descricao: r.descricao, severidade: severidade(r.probabilidade, r.impacto), estado: r.estado, atualizadoEm: r.atualizadoEm.toISOString() })),
    sobre,
  });
  const linhas = alertas.flatMap((a) => a.para.map((utilizadorId) => ({ utilizadorId, chave: a.chave, mensagem: a.mensagem, ligacao: a.ligacao })));
  let criados = 0;
  for (let i = 0; i < linhas.length; i += 200) {
    const r = await db.insert(schema.notificacoes).values(linhas.slice(i, i + 200))
      .onConflictDoNothing({ target: [schema.notificacoes.utilizadorId, schema.notificacoes.chave] }).returning({ id: schema.notificacoes.id });
    criados += r.length;
  }
  return { executou: true, criados };
}
