import "server-only";
import { and, asc, desc, eq, gt, sql, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { auditar, notificar, criarProjeto, faseDoProjeto, proximoNumero, type NovoProjeto } from "./nucleo";
export { auditar, notificar, criarProjeto, faseDoProjeto, proximoNumero, type NovoProjeto };
import { exigirUtilizador, type Utilizador } from "./auth";
import { podeFazer, papeisAprovacao, type Acao, type PapelProjeto } from "./permissoes";
import { validarAtividadeRaci, type LetraRaci } from "./dominio";

export class ErroPermissao extends Error {
  constructor(msg = "Sem permissão para esta operação.") { super(msg); }
}


export function exigirGlobal(u: Utilizador, acao: Acao) {
  if (!podeFazer(acao, { papelGlobal: u.papelGlobal })) throw new ErroPermissao();
}

export async function papeisNoProjeto(utilizadorId: string, projetoId: string): Promise<PapelProjeto[]> {
  const linhas = await db
    .select({ papel: schema.membrosProjeto.papel })
    .from(schema.membrosProjeto)
    .where(and(eq(schema.membrosProjeto.projetoId, projetoId), eq(schema.membrosProjeto.utilizadorId, utilizadorId)));
  return linhas.map((l) => l.papel);
}

export type ContextoProjeto = Awaited<ReturnType<typeof carregarContexto>>;

async function carregarContexto(projetoId: string, u: Utilizador) {
  const [projeto] = await db.select().from(schema.projetos).where(eq(schema.projetos.id, projetoId)).limit(1);
  if (!projeto || projeto.arquivado) return null;
  const papeis = await papeisNoProjeto(u.id, projetoId);
  const ctx = { papelGlobal: u.papelGlobal, papeisProjeto: papeis, projetoConfidencial: projeto.confidencial };
  return {
    u,
    projeto,
    papeis,
    pode: (a: Acao) => podeFazer(a, ctx),
    papeisAprovacao: papeisAprovacao(ctx),
  };
}

/** Para páginas: carrega projeto e verifica que o utilizador o pode ver (404 caso contrário). */
export async function contextoProjetoPagina(projetoId: string) {
  const u = await exigirUtilizador();
  if (!/^[0-9a-f-]{36}$/i.test(projetoId)) notFound();
  const c = await carregarContexto(projetoId, u);
  if (!c || !c.pode("ver_projeto")) notFound();
  return c;
}

/** Para Server Actions: exige sessão e a permissão indicada no projeto. */
export async function contextoProjetoAcao(projetoId: string, acao: Acao) {
  const u = await exigirUtilizador();
  const c = await carregarContexto(projetoId, u);
  if (!c || !c.pode("ver_projeto") || !c.pode(acao)) throw new ErroPermissao();
  return c;
}

/** Filtro SQL de visibilidade de projetos para listas (dashboard, roadmap). */
export function filtroVisibilidade(u: Utilizador) {
  if (u.papelGlobal === "admin" || u.papelGlobal === "pmo") return sql`${schema.projetos.arquivado} = false`;
  return sql`${schema.projetos.arquivado} = false and (${schema.projetos.confidencial} = false or exists (
    select 1 from ${schema.membrosProjeto} m where m.projeto_id = ${schema.projetos.id} and m.utilizador_id = ${u.id}
  ))`;
}

// ---------- Checklist com verificação automática ----------
export interface EstadoItem {
  id: string;
  descricao: string;
  obrigatorio: boolean;
  chave: string | null;
  automatico: boolean;
  completo: boolean;
  detalhe?: string;
}

/** Verificações automáticas por chave. Devolve null se a chave não for verificável automaticamente. */
async function verificar(chave: string, projetoId: string): Promise<{ ok: boolean; detalhe?: string } | null> {
  switch (chave) {
    case "charter": {
      const [c] = await db.select().from(schema.charters).where(eq(schema.charters.projetoId, projetoId));
      const ok = !!(c?.asIs?.trim() && c?.toBe?.trim() && (c?.obstaculos?.trim() || c?.riscosPotenciais?.trim() || c?.macroBeneficios?.trim()));
      return { ok, detalhe: ok ? undefined : "AS IS, TO BE e BIG PICTURE têm de estar preenchidos" };
    }
    case "stakeholders": {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.stakeholders).where(eq(schema.stakeholders.projetoId, projetoId));
      return { ok: r.n > 0, detalhe: r.n > 0 ? `${r.n} registados` : "Sem stakeholders" };
    }
    case "equipa": {
      const rows = await db.select({ papel: schema.membrosProjeto.papel }).from(schema.membrosProjeto).where(eq(schema.membrosProjeto.projetoId, projetoId));
      const s = new Set(rows.map((r) => r.papel));
      const falta = (["gestor", "owner", "sponsor"] as const).filter((p) => !s.has(p));
      return { ok: falta.length === 0, detalhe: falta.length ? `Falta: ${falta.join(", ")}` : undefined };
    }
    case "raci": {
      const v = await validarRaciProjeto(projetoId);
      return { ok: v.total > 0 && v.invalidas === 0, detalhe: v.total === 0 ? "Sem atividades" : v.invalidas ? `${v.invalidas} atividade(s) inválida(s)` : undefined };
    }
    case "pds": {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.pds)
        .where(and(eq(schema.pds.projetoId, projetoId), eq(schema.pds.submetido, true)));
      return { ok: r.n > 0, detalhe: r.n > 0 ? `${r.n} submetido(s)` : "Nenhum PDS submetido" };
    }
    case "drn": {
      const [d] = await db.select().from(schema.drns).where(eq(schema.drns.projetoId, projetoId));
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.requisitos).where(eq(schema.requisitos.projetoId, projetoId));
      const ok = !!(d?.visaoGlobal?.trim() && d?.inclusoes?.trim()) && r.n > 0;
      return { ok, detalhe: ok ? `${r.n} requisito(s)` : "Visão global, inclusões e pelo menos um requisito" };
    }
    case "beneficios": {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.beneficios).where(eq(schema.beneficios.projetoId, projetoId));
      return { ok: r.n > 0, detalhe: r.n > 0 ? `${r.n} benefício(s)` : "Sem benefícios registados" };
    }
    case "wbs": {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.tarefas).where(eq(schema.tarefas.projetoId, projetoId));
      return { ok: r.n > 0, detalhe: r.n > 0 ? `${r.n} tarefa(s)` : "WBS vazia" };
    }
    case "baseline": {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.baselines).where(eq(schema.baselines.projetoId, projetoId));
      return { ok: r.n > 0, detalhe: r.n > 0 ? undefined : "Sem baseline guardada" };
    }
    case "comunicacao": {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.planoComunicacao).where(eq(schema.planoComunicacao.projetoId, projetoId));
      return { ok: r.n > 0, detalhe: r.n > 0 ? undefined : "Plano de comunicação vazio" };
    }
    case "cr": {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.changeRequests)
        .where(and(eq(schema.changeRequests.projetoId, projetoId), inArray(schema.changeRequests.estado, ["registado", "em_analise"])));
      return { ok: r.n === 0, detalhe: r.n ? `${r.n} por decidir` : undefined };
    }
    case "orcamento": {
      const [o] = await db.select().from(schema.orcamentos).where(eq(schema.orcamentos.projetoId, projetoId));
      return { ok: !!o?.aprovado, detalhe: o?.aprovado ? undefined : "Orçamento por aprovar (Finanças)" };
    }
    case "deliverables": {
      const ds = await db.select({ aceite: schema.deliverables.aceite }).from(schema.deliverables).where(eq(schema.deliverables.projetoId, projetoId));
      const falta = ds.filter((d) => !d.aceite).length;
      return { ok: ds.length > 0 && falta === 0, detalhe: ds.length === 0 ? "Sem deliverables" : falta ? `${falta} por aceitar` : undefined };
    }
    case "signoff": {
      const [e] = await db.select().from(schema.encerramentos).where(eq(schema.encerramentos.projetoId, projetoId));
      return { ok: !!e?.signoffEm, detalhe: e?.signoffEm ? undefined : "Aguarda sign-off do Owner" };
    }
    case "retro": {
      const [e] = await db.select().from(schema.encerramentos).where(eq(schema.encerramentos.projetoId, projetoId));
      return { ok: !!e?.retroGeral?.trim(), detalhe: e?.retroGeral?.trim() ? undefined : "Retrospetiva por preencher" };
    }
    case "handover": {
      const [e] = await db.select().from(schema.encerramentos).where(eq(schema.encerramentos.projetoId, projetoId));
      return { ok: !!e?.handover?.trim(), detalhe: e?.handover?.trim() ? undefined : "Handover por preencher" };
    }
    case "licoes": {
      const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.licoesAprendidas).where(eq(schema.licoesAprendidas.projetoId, projetoId));
      return { ok: r.n > 0, detalhe: r.n ? `${r.n} registada(s)` : "Sem lições" };
    }
    default:
      return null;
  }
}

export async function validarRaciProjeto(projetoId: string) {
  const atividades = await db.select().from(schema.atividadesRaci).where(eq(schema.atividadesRaci.projetoId, projetoId));
  const ids = atividades.map((a) => a.id);
  const atrib = ids.length
    ? await db.select().from(schema.atribuicoesRaci).where(inArray(schema.atribuicoesRaci.atividadeId, ids))
    : [];
  let invalidas = 0;
  for (const a of atividades) {
    const letras = atrib.filter((x) => x.atividadeId === a.id).map((x) => x.letra as LetraRaci);
    if (!validarAtividadeRaci(letras).valida) invalidas++;
  }
  return { total: atividades.length, invalidas };
}

export async function estadoChecklist(faseId: string, projetoId: string): Promise<EstadoItem[]> {
  const itens = await db.select().from(schema.itensChecklist)
    .where(eq(schema.itensChecklist.faseId, faseId)).orderBy(asc(schema.itensChecklist.ordem));
  const out: EstadoItem[] = [];
  for (const i of itens) {
    const auto = i.chave ? await verificar(i.chave, projetoId) : null;
    out.push({
      id: i.id, descricao: i.descricao, obrigatorio: i.obrigatorio, chave: i.chave,
      automatico: !!auto,
      completo: auto ? auto.ok : i.completoManual,
      detalhe: auto?.detalhe,
    });
  }
  return out;
}


/** Texto sugerido para "O que já fizemos": ações e itens fechados desde o último PDS submetido. */
export async function sugestaoFeito(projetoId: string): Promise<string> {
  const [ultimo] = await db.select({ c: schema.pds.criadoEm }).from(schema.pds)
    .where(and(eq(schema.pds.projetoId, projetoId), eq(schema.pds.submetido, true))).orderBy(desc(schema.pds.criadoEm)).limit(1);
  const desde = ultimo?.c ?? new Date(0);
  const fechados = await db.select().from(schema.registos)
    .where(and(eq(schema.registos.projetoId, projetoId), eq(schema.registos.estado, "fechado"), gt(schema.registos.fechadoEm, desde)));
  return fechados.map((r) => `- ${r.descricao}`).join("\n");
}


/** V3 · Texto sugerido para "Próximos passos": tarefas da WBS e ações abertas com datas nos próximos 14 dias. */
export async function sugestaoProximos(projetoId: string): Promise<string> {
  const [tarefas, acoes] = await Promise.all([
    db.select().from(schema.tarefas).where(and(eq(schema.tarefas.projetoId, projetoId),
      sql`${schema.tarefas.progresso} < 100 and ${schema.tarefas.inicio} <= current_date + 14 and ${schema.tarefas.fim} >= current_date`))
      .orderBy(asc(schema.tarefas.fim)).limit(10),
    db.select().from(schema.registos).where(and(eq(schema.registos.projetoId, projetoId), eq(schema.registos.tipo, "acao"),
      sql`${schema.registos.estado} <> 'fechado' and ${schema.registos.dataLimite} <= current_date + 14`))
      .orderBy(asc(schema.registos.dataLimite)).limit(10),
  ]);
  const fmt = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
  return [
    ...tarefas.map((t) => `- ${t.nome}${t.responsavel ? ` (${t.responsavel})` : ""}, até ${fmt(t.fim)}`),
    ...acoes.map((a) => `- ${a.descricao}${a.responsavelTexto ? ` (${a.responsavelTexto})` : ""}, até ${fmt(a.dataLimite)}`),
  ].join("\n");
}
