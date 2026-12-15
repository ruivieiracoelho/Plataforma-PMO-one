import "server-only";
import { and, eq, gte, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Utilizador } from "./auth";
import {
  capacidadeHoras, competencias, dataISO, Granularidade, HORAS_SEMANA_PADRAO, nivelCarga, NivelCarga, periodos, Periodo, procuraHoras,
} from "./dominio";

export type Vista = "pessoa" | "perfil" | "equipa";
export interface Filtros { vista: Vista; gran: Granularidade; de: string; n: number; equipa: string; competencia: string }
export interface Celula { capacidade: number; procura: number; nivel: NivelCarga }
export interface Linha { chave: string; nome: string; detalhe: string; href?: string; celulas: Celula[] }

export function lerFiltros(sp: Record<string, string | string[] | undefined>): Filtros {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const vista = (["pessoa", "perfil", "equipa"].includes(s("vista")) ? s("vista") : "pessoa") as Vista;
  const gran = (s("gran") === "mes" ? "mes" : "semana") as Granularidade;
  const de = /^\d{4}-\d{2}-\d{2}$/.test(s("de")) ? s("de") : dataISO(new Date());
  const nMax = gran === "mes" ? 12 : 26;
  const n = Math.min(nMax, Math.max(1, Number(s("n")) || (gran === "mes" ? 6 : 12)));
  return { vista, gran, de, n, equipa: s("equipa"), competencia: s("competencia") };
}

export type Ajustes = Map<string, { cancelar: boolean; dias: number }>;
const deslocar = (iso: string, dias: number) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10); };

/** Heatmap; com `ajustes` (what-if) aplica cancelamentos e adiamentos às alocações dos projetos. */
export async function calcularHeatmap(f: Filtros, u: Utilizador, ajustes?: Ajustes) {
  const ps = periodos(f.de, f.n, f.gran);
  const ini = ps[0].inicio, fim = ps[ps.length - 1].fim;
  const [equipas, recursosTodos, aus, alocs] = await Promise.all([
    db.select().from(schema.equipas),
    db.select().from(schema.recursos).where(eq(schema.recursos.ativo, true)),
    db.select().from(schema.ausencias).where(and(lte(schema.ausencias.inicio, fim), gte(schema.ausencias.fim, ini))),
    db.select({
      a: schema.alocacoes, codigo: schema.projetos.codigo, nome: schema.projetos.nome, confidencial: schema.projetos.confidencial, estado: schema.projetos.estado,
    }).from(schema.alocacoes).innerJoin(schema.projetos, eq(schema.alocacoes.projetoId, schema.projetos.id))
      .where(ajustes ? eq(schema.projetos.arquivado, false) : and(lte(schema.alocacoes.inicio, fim), gte(schema.alocacoes.fim, ini), eq(schema.projetos.arquivado, false))),
  ]).then(([e, r, au, al]) => {
    if (!ajustes) return [e, r, au, al] as const;
    const al2 = al.flatMap((x) => {
      const aj = ajustes.get(x.a.projetoId);
      if (aj?.cancelar) return [];
      if (!aj?.dias) return [x];
      return [{ ...x, a: { ...x.a, inicio: deslocar(x.a.inicio, aj.dias), fim: deslocar(x.a.fim, aj.dias) } }];
    }).filter((x) => x.a.inicio <= fim && x.a.fim >= ini);
    return [e, r, au, al2] as const;
  });
  // Projetos cancelados, suspensos ou encerrados não geram procura.
  const ativas = alocs.filter((x) => x.estado === "ativo" || x.estado === "rascunho");
  const recursos = recursosTodos.filter((r) =>
    (!f.equipa || r.equipaId === f.equipa) &&
    (!f.competencia || competencias(r.competencias).some((c) => c.toLowerCase() === f.competencia.toLowerCase())));
  const porId = new Map(recursosTodos.map((r) => [r.id, r]));
  const hs = (rid: string | null) => Number(rid ? porId.get(rid)?.horasSemana ?? HORAS_SEMANA_PADRAO : HORAS_SEMANA_PADRAO);
  const cel = (cap: number, pro: number): Celula => ({ capacidade: cap, procura: pro, nivel: nivelCarga(pro, cap) });
  const capRec = (rs: typeof recursos, p: Periodo) => rs.reduce((t, r) => t + capacidadeHoras(r, aus, p), 0);
  const proc = (as: typeof ativas, p: Periodo) => as.reduce((t, x) => t + procuraHoras(x.a, hs(x.a.recursoId), aus, p), 0);

  let linhas: Linha[] = [];
  if (f.vista === "pessoa") {
    linhas = recursos.map((r) => {
      const as = ativas.filter((x) => x.a.recursoId === r.id);
      return {
        chave: r.id, nome: r.nome, href: `/capacidade/recursos/${r.id}`,
        detalhe: [r.perfil, equipas.find((e) => e.id === r.equipaId)?.nome, r.externo ? "externo" : null].filter(Boolean).join(" · "),
        celulas: ps.map((p) => cel(capacidadeHoras(r, aus, p), proc(as, p))),
      };
    });
  } else if (f.vista === "perfil") {
    const perfis = [...new Set([...recursos.map((r) => r.perfil), ...ativas.map((x) => x.a.perfil)])].sort((a, b) => a.localeCompare(b, "pt"));
    linhas = perfis.map((pf) => {
      const rs = recursos.filter((r) => r.perfil === pf);
      const as = ativas.filter((x) => x.a.perfil === pf && (!x.a.recursoId || rs.some((r) => r.id === x.a.recursoId)));
      const gen = as.filter((x) => !x.a.recursoId).length;
      return { chave: pf, nome: pf, detalhe: `${rs.length} pessoa(s)${gen ? ` · ${gen} alocação(ões) sem pessoa` : ""}`, celulas: ps.map((p) => cel(capRec(rs, p), proc(as, p))) };
    });
  } else {
    const grupos = [...equipas.filter((e) => !f.equipa || e.id === f.equipa).map((e) => ({ id: e.id as string | null, nome: e.nome })), { id: null, nome: "Sem equipa" }];
    linhas = grupos.map((g) => {
      const rs = recursos.filter((r) => r.equipaId === g.id);
      const as = ativas.filter((x) => x.a.recursoId && rs.some((r) => r.id === x.a.recursoId));
      return { chave: g.id ?? "-", nome: g.nome, detalhe: `${rs.length} pessoa(s)`, celulas: ps.map((p) => cel(capRec(rs, p), proc(as, p))) };
    }).filter((l) => l.detalhe !== "0 pessoa(s)");
  }

  // Procura genérica ainda sem pessoa (só faz sentido sem filtro de equipa/competência).
  const genericas = ativas.filter((x) => !x.a.recursoId);
  const semPessoa: Linha | null = genericas.length && f.vista !== "perfil" && !f.equipa && !f.competencia
    ? { chave: "_gen", nome: "Procura sem pessoa atribuída", detalhe: `${genericas.length} alocação(ões) por perfil`, celulas: ps.map((p) => cel(0, proc(genericas, p))) }
    : null;

  const verNome = (x: (typeof ativas)[number]) => !x.confidencial || u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  const alertas = linhas.flatMap((l) => l.celulas.map((c, i) => ({ l, c, p: ps[i] })).filter((x) => x.c.nivel === "sobre"))
    .map((x) => ({ nome: x.l.nome, href: x.l.href, periodo: x.p.rotulo, pct: x.c.capacidade ? Math.round((x.c.procura / x.c.capacidade) * 100) : null }));
  const limite = ps[Math.min(3, ps.length - 1)].fim;
  const porAtribuir = genericas.filter((x) => x.a.inicio <= limite)
    .map((x) => ({ projeto: verNome(x) ? `${x.codigo} · ${x.nome}` : "Projeto confidencial", projetoId: verNome(x) ? x.a.projetoId : null, perfil: x.a.perfil, inicio: x.a.inicio, pct: x.a.percentagem }));
  return { periodos: ps, linhas, semPessoa, alertas, porAtribuir, equipas, competencias: [...new Set(recursosTodos.flatMap((r) => competencias(r.competencias)))].sort() };
}
