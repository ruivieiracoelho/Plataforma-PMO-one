// Modelos de projeto: captura de um projeto existente e aplicação a um projeto novo. Sem imports de Next.
import { and, asc, eq, ne } from "drizzle-orm";
import { schema } from "@/db";
import type { Tx } from "@/db";
import type { Fase } from "./dominio";

type Ex = Tx | typeof import("@/db").db;
export interface ConteudoModelo {
  tarefas: { codigoWbs: string; nome: string; marco: boolean; esforcoHoras: string | null }[];
  requisitos: { descricao: string; tipo: string; prioridade: string }[];
  riscos: { descricao: string; probabilidade: number; impacto: number; mitigacao: string | null }[];
  comunicacao: { destinatario: string; conteudo: string; frequencia: string; canal: string; nivelDetalhe: string | null }[];
  alocacoes: { perfil: string; fase: Fase | null; percentagem: number }[];
}

export async function capturarModelo(ex: Ex, projetoId: string): Promise<ConteudoModelo> {
  const [t, r, ri, c, a] = await Promise.all([
    ex.select().from(schema.tarefas).where(eq(schema.tarefas.projetoId, projetoId)),
    ex.select().from(schema.requisitos).where(and(eq(schema.requisitos.projetoId, projetoId), ne(schema.requisitos.estado, "rejeitado"))).orderBy(asc(schema.requisitos.numero)),
    ex.select().from(schema.riscos).where(eq(schema.riscos.projetoId, projetoId)),
    ex.select().from(schema.planoComunicacao).where(eq(schema.planoComunicacao.projetoId, projetoId)),
    ex.select().from(schema.alocacoes).where(eq(schema.alocacoes.projetoId, projetoId)),
  ]);
  return {
    tarefas: t.map((x) => ({ codigoWbs: x.codigoWbs, nome: x.nome, marco: x.marco, esforcoHoras: x.esforcoHoras })),
    requisitos: r.map((x) => ({ descricao: x.descricao, tipo: x.tipo, prioridade: x.prioridade })),
    riscos: ri.map((x) => ({ descricao: x.descricao, probabilidade: x.probabilidade, impacto: x.impacto, mitigacao: x.mitigacao })),
    comunicacao: c.map((x) => ({ destinatario: x.destinatario, conteudo: x.conteudo, frequencia: x.frequencia, canal: x.canal, nivelDetalhe: x.nivelDetalhe })),
    // Alocações passam a genéricas (por perfil): um modelo não deve fixar pessoas.
    alocacoes: a.map((x) => ({ perfil: x.perfil, fase: x.fase, percentagem: x.percentagem })),
  };
}

/** Aplica o modelo a um projeto (normalmente acabado de criar). Alocações usam as datas previstas da fase. */
export async function aplicarModelo(ex: Ex, projetoId: string, m: ConteudoModelo) {
  const ordenadas = [...m.tarefas].sort((x, y) => x.codigoWbs.split(".").length - y.codigoWbs.split(".").length);
  const ids = new Map<string, string>();
  for (const t of ordenadas) {
    const pai = t.codigoWbs.includes(".") ? ids.get(t.codigoWbs.slice(0, t.codigoWbs.lastIndexOf("."))) ?? null : null;
    const [n] = await ex.insert(schema.tarefas).values({ projetoId, paiId: pai, codigoWbs: t.codigoWbs, nome: t.nome, marco: t.marco, esforcoHoras: t.esforcoHoras }).returning({ id: schema.tarefas.id });
    ids.set(t.codigoWbs, n.id);
  }
  if (m.requisitos.length) await ex.insert(schema.requisitos).values(m.requisitos.map((r, i) => ({ projetoId, numero: i + 1, ...r })));
  if (m.riscos.length) await ex.insert(schema.riscos).values(m.riscos.map((r) => ({ projetoId, ...r })));
  if (m.comunicacao.length) await ex.insert(schema.planoComunicacao).values(m.comunicacao.map((c) => ({ projetoId, ...c })));
  if (m.alocacoes.length) {
    const fases = await ex.select().from(schema.fases).where(eq(schema.fases.projetoId, projetoId));
    const linhas = m.alocacoes.flatMap((a) => {
      const f = fases.find((x) => x.tipo === a.fase);
      return f?.inicioPrevisto && f.fimPrevisto ? [{ projetoId, perfil: a.perfil, fase: a.fase, percentagem: a.percentagem, inicio: f.inicioPrevisto, fim: f.fimPrevisto }] : [];
    });
    if (linhas.length) await ex.insert(schema.alocacoes).values(linhas);
  }
}
