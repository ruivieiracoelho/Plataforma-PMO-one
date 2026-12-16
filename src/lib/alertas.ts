// V3.2 · Regras de alertas automáticos (funções puras, testadas em alertas.test.ts).
// Cada alerta tem uma chave de deduplicação: o mesmo alerta não é criado duas vezes para a mesma pessoa.
// Regras e prazos [Pressuposto], descritos em docs/11-versao-3.md.

export type TipoAlerta = "pds_atraso" | "gate_pendente" | "acao_vencida" | "tarefa_atrasada" | "fim_ultrapassado" | "risco_sem_revisao" | "sobrealocacao";

export const REGRAS_ALERTA: { tipo: TipoAlerta; nome: string; para: string; repete: string }[] = [
  { tipo: "pds_atraso", nome: "PDS em atraso", para: "Gestor do projeto", repete: "uma vez por semana" },
  { tipo: "gate_pendente", nome: "Gate pendente há mais de 5 dias", para: "Aprovadores que ainda não decidiram", repete: "uma vez por semana" },
  { tipo: "acao_vencida", nome: "Ação vencida", para: "Responsável da ação", repete: "uma vez" },
  { tipo: "tarefa_atrasada", nome: "Tarefa com fim ultrapassado e por concluir", para: "Gestor do projeto", repete: "uma vez por tarefa" },
  { tipo: "fim_ultrapassado", nome: "Data de fim do projeto ultrapassada", para: "Gestor do projeto", repete: "uma vez por data de fim" },
  { tipo: "risco_sem_revisao", nome: "Risco crítico sem revisão há 30 dias", para: "Gestor do projeto", repete: "uma vez por mês" },
  { tipo: "sobrealocacao", nome: "Sobrealocação acima de 110% nas próximas 2 semanas", para: "PMO e a própria pessoa", repete: "uma vez por semana" },
];

export const DIAS_GATE_PENDENTE = 5;
export const DIAS_RISCO_SEM_REVISAO = 30;

export interface Alerta { tipo: TipoAlerta; para: string[]; chave: string; mensagem: string; ligacao: string }

export interface ProjetoA { id: string; codigo: string; nome: string; estado: string; fase: string; fimPrevisto: string | null; gestores: string[]; sponsors: string[]; pdsEmAtraso: boolean }
export interface GateA { id: string; projetoId: string; ronda: number; pedidoEm: string | null; aprovadoresPapeis: string[]; papeisDecididos: string[]; nome: string }
export interface AcaoA { id: string; projetoId: string; descricao: string; responsavelId: string | null; dataLimite: string | null; estado: string }
export interface TarefaA { id: string; projetoId: string; nome: string; fim: string | null; progresso: number; folha: boolean }
export interface RiscoA { id: string; projetoId: string; descricao: string; severidade: number; estado: string; atualizadoEm: string }
export interface SobreA { recursoId: string; nome: string; utilizadorId: string | null; semana: string; /** null quando a semana não tem capacidade (ausência ou feriado) */ pct: number | null; horas?: number }

const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a.slice(0, 10))) / 86_400_000);

/** Segunda-feira da semana (ISO yyyy-mm-dd), usada nas chaves que repetem semanalmente. */
export function semanaDe(hoje: string): string {
  const d = new Date(hoje + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function gerarAlertas(i: {
  hoje: string; ativos: Set<TipoAlerta>; pmo: string[]; riscoCritico: number;
  projetos: ProjetoA[]; gates: GateA[]; acoes: AcaoA[]; tarefas: TarefaA[]; riscos: RiscoA[]; sobre: SobreA[];
}): Alerta[] {
  const out: Alerta[] = [];
  const sem = semanaDe(i.hoje);
  const mes = i.hoje.slice(0, 7);
  const P = new Map(i.projetos.map((p) => [p.id, p]));
  const vivo = (p?: ProjetoA) => !!p && (p.estado === "ativo" || p.estado === "rascunho");
  const add = (a: Alerta) => { if (i.ativos.has(a.tipo) && a.para.length) out.push({ ...a, para: [...new Set(a.para)] }); };

  for (const p of i.projetos) {
    if (!vivo(p)) continue;
    if (p.pdsEmAtraso) add({ tipo: "pds_atraso", para: p.gestores, chave: `pds:${p.id}:${sem}`, mensagem: `${p.codigo} · PDS em atraso: submeta o ponto de situação.`, ligacao: `/projetos/${p.id}/pds` });
    if (p.estado === "ativo" && p.fimPrevisto && p.fimPrevisto < i.hoje)
      add({ tipo: "fim_ultrapassado", para: p.gestores, chave: `fim:${p.id}:${p.fimPrevisto}`, mensagem: `${p.codigo} · A data de fim prevista (${p.fimPrevisto.split("-").reverse().join("/")}) já passou. Atualize o plano ou abra um change request.`, ligacao: `/projetos/${p.id}` });
  }
  for (const g of i.gates) {
    const p = P.get(g.projetoId);
    if (!vivo(p) || !g.pedidoEm || dias(g.pedidoEm, i.hoje) <= DIAS_GATE_PENDENTE) continue;
    const falta = g.aprovadoresPapeis.filter((x) => !g.papeisDecididos.includes(x));
    const para = [...(falta.includes("pmo") ? i.pmo : []), ...(falta.includes("sponsor") ? p!.sponsors : [])];
    add({ tipo: "gate_pendente", para, chave: `gate:${g.id}:${g.ronda}:${sem}`, mensagem: `${p!.codigo} · ${g.nome} aguarda a sua decisão há ${dias(g.pedidoEm, i.hoje)} dias.`, ligacao: `/projetos/${p!.id}/ciclo` });
  }
  for (const a of i.acoes) {
    const p = P.get(a.projetoId);
    if (!vivo(p) || a.estado === "fechado" || !a.dataLimite || a.dataLimite >= i.hoje || !a.responsavelId) continue;
    add({ tipo: "acao_vencida", para: [a.responsavelId], chave: `acao:${a.id}`, mensagem: `${p!.codigo} · Ação vencida: ${a.descricao}`, ligacao: `/trabalho` });
  }
  for (const t of i.tarefas) {
    const p = P.get(t.projetoId);
    if (!vivo(p) || !t.folha || !t.fim || t.fim >= i.hoje || t.progresso >= 100) continue;
    add({ tipo: "tarefa_atrasada", para: p!.gestores, chave: `tarefa:${t.id}:${t.fim}`, mensagem: `${p!.codigo} · Tarefa atrasada: ${t.nome} (fim ${t.fim.split("-").reverse().join("/")}, ${t.progresso}%).`, ligacao: `/projetos/${p!.id}/plano` });
  }
  for (const r of i.riscos) {
    const p = P.get(r.projetoId);
    if (!vivo(p) || r.estado === "fechado" || r.severidade < i.riscoCritico || dias(r.atualizadoEm, i.hoje) < DIAS_RISCO_SEM_REVISAO) continue;
    add({ tipo: "risco_sem_revisao", para: p!.gestores, chave: `risco:${r.id}:${mes}`, mensagem: `${p!.codigo} · Risco crítico (${r.severidade}) sem revisão há ${dias(r.atualizadoEm, i.hoje)} dias: ${r.descricao}`, ligacao: `/projetos/${p!.id}/riscos` });
  }
  for (const s of i.sobre) {
    add({ tipo: "sobrealocacao", para: [...i.pmo, ...(s.utilizadorId ? [s.utilizadorId] : [])], chave: `sobre:${s.recursoId}:${s.semana}`, mensagem: s.pct === null
      ? `${s.nome} tem ${s.horas ?? 0} h alocadas na semana de ${s.semana.split("-").reverse().join("/")}, em que não tem capacidade (ausência ou feriado).`
      : `${s.nome} está alocado a ${s.pct}% na semana de ${s.semana.split("-").reverse().join("/")}.`, ligacao: `/capacidade/planeador?de=${s.semana}` });
  }
  return out;
}
