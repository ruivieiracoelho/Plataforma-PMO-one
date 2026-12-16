// V3 · Saúde calculada do projeto. Funções puras, testadas em saude.test.ts.
// O sistema calcula um RAG por dimensão a partir dos dados que já existem (WBS, baseline,
// custos, riscos, ações, change requests, PDS). O gestor confirma ou ajusta no PDS.
// Limiares marcados [Pressuposto] em docs/11-versao-3.md §5.

export type Cor = "verde" | "ambar" | "vermelho";

export interface TarefaSaude {
  id: string;
  paiId: string | null;
  inicio: string | null;
  fim: string | null;
  progresso: number;
  esforcoHoras: string | number | null;
}

export interface DadosSaude {
  hoje: string; // ISO yyyy-mm-dd
  estado: string; // estado do projeto
  fimPrevisto: string | null;
  tarefas: TarefaSaude[];
  fimBaseline: string | null; // fim da última tarefa na baseline ativa
  custoReferencia: number | null; // orçamento aprovado ou, sem aprovação, soma do orçado
  custoPrevisao: number | null;
  riscosSeveridade: number[]; // severidades dos riscos abertos
  acoesVencidas: number;
  crPendentes: number;
  pdsEmAtraso: boolean;
}

export interface Dimensao {
  cor: Cor | null; // null = sem dados para calcular
  motivos: string[];
}

export interface Saude {
  global: Dimensao;
  prazo: Dimensao;
  custo: Dimensao;
  ambito: Dimensao;
  spi: number | null;
  progressoReal: number | null;
  progressoPlaneado: number | null;
  desvioDias: number | null;
}

// [Pressuposto] limiares iniciais, a afinar pelo PMO
export const LIMIARES = {
  prazoAmbarDias: 1,
  prazoVermelhoDias: 10,
  spiAmbar: 0.9,
  spiVermelho: 0.8,
  custoAmbarPct: 0.05,
  custoVermelhoPct: 0.1,
  riscoCritico: 20,
  riscoAlto: 15,
  acoesVencidasAmbar: 3,
  crPendentesAmbar: 1,
  crPendentesVermelho: 4,
};
export type Limiares = typeof LIMIARES;

/** Descrição dos limiares para o ecrã de configuração (unidade e intervalo aceite). */
export const CAMPOS_LIMIARES: { chave: keyof Limiares; rotulo: string; min: number; max: number; passo: number }[] = [
  { chave: "prazoAmbarDias", rotulo: "Prazo: dias de atraso vs baseline para Âmbar", min: 0, max: 365, passo: 1 },
  { chave: "prazoVermelhoDias", rotulo: "Prazo: dias de atraso vs baseline acima dos quais é Vermelho", min: 0, max: 365, passo: 1 },
  { chave: "spiAmbar", rotulo: "SPI abaixo do qual é Âmbar", min: 0, max: 2, passo: 0.01 },
  { chave: "spiVermelho", rotulo: "SPI abaixo do qual é Vermelho", min: 0, max: 2, passo: 0.01 },
  { chave: "custoAmbarPct", rotulo: "Custo: desvio da previsão acima do qual é Âmbar (0,05 = 5%)", min: 0, max: 5, passo: 0.01 },
  { chave: "custoVermelhoPct", rotulo: "Custo: desvio da previsão acima do qual é Vermelho (0,10 = 10%)", min: 0, max: 5, passo: 0.01 },
  { chave: "riscoCritico", rotulo: "Severidade de risco crítico (agrava o global)", min: 1, max: 25, passo: 1 },
  { chave: "riscoAlto", rotulo: "Severidade de risco alto", min: 1, max: 25, passo: 1 },
  { chave: "acoesVencidasAmbar", rotulo: "Ações vencidas que tornam o global Âmbar", min: 1, max: 100, passo: 1 },
  { chave: "crPendentesAmbar", rotulo: "Change requests por decidir para Âmbar no âmbito", min: 1, max: 100, passo: 1 },
  { chave: "crPendentesVermelho", rotulo: "Change requests por decidir para Vermelho no âmbito", min: 1, max: 100, passo: 1 },
];

/** Junta valores guardados aos valores por omissão, ignorando o que não for número válido ou estiver fora do intervalo. */
export function normalizarLimiares(guardado: unknown): Limiares {
  const out = { ...LIMIARES };
  if (guardado && typeof guardado === "object") {
    for (const c of CAMPOS_LIMIARES) {
      const v = Number((guardado as Record<string, unknown>)[c.chave]);
      if (Number.isFinite(v) && v >= c.min && v <= c.max) out[c.chave] = v;
    }
  }
  return out;
}

/** Regras de coerência entre limiares; devolve mensagens de erro. */
export function validarLimiares(l: Limiares): string[] {
  const e: string[] = [];
  if (l.prazoVermelhoDias < l.prazoAmbarDias) e.push("O limiar de Vermelho do prazo tem de ser maior ou igual ao de Âmbar.");
  if (l.spiVermelho > l.spiAmbar) e.push("O SPI de Vermelho tem de ser menor ou igual ao de Âmbar.");
  if (l.custoVermelhoPct < l.custoAmbarPct) e.push("O desvio de custo de Vermelho tem de ser maior ou igual ao de Âmbar.");
  if (l.riscoCritico < l.riscoAlto) e.push("A severidade crítica tem de ser maior ou igual à alta.");
  if (l.crPendentesVermelho < l.crPendentesAmbar) e.push("O número de CRs para Vermelho tem de ser maior ou igual ao de Âmbar.");
  return e;
}

const ORDEM: Record<Cor, number> = { verde: 0, ambar: 1, vermelho: 2 };
export function pior(...cores: (Cor | null)[]): Cor | null {
  const v = cores.filter((c): c is Cor => !!c);
  if (!v.length) return null;
  return v.reduce((a, b) => (ORDEM[b] > ORDEM[a] ? b : a));
}

const dia = (iso: string) => Date.parse(iso) / 86_400_000;

/** Progresso real e planeado (0–100), ponderado pelo esforço das tarefas-folha. Sem esforço, peso 1. */
export function progressoWbs(tarefas: TarefaSaude[], hoje: string): { real: number | null; planeado: number | null } {
  const pais = new Set(tarefas.map((t) => t.paiId).filter(Boolean));
  const folhas = tarefas.filter((t) => !pais.has(t.id));
  if (!folhas.length) return { real: null, planeado: null };
  let peso = 0, real = 0, plan = 0, comDatas = 0;
  const h = dia(hoje);
  for (const t of folhas) {
    const w = Number(t.esforcoHoras ?? 0) || 1;
    peso += w;
    real += w * t.progresso;
    if (t.inicio && t.fim) {
      comDatas++;
      const i = dia(t.inicio), f = dia(t.fim) + 1;
      const frac = h <= i ? 0 : h >= f ? 1 : (h - i) / (f - i);
      plan += w * frac * 100;
    }
  }
  return { real: Math.round(real / peso), planeado: comDatas ? Math.round(plan / peso) : null };
}

export function tarefasAtrasadas(tarefas: TarefaSaude[], hoje: string): number {
  const pais = new Set(tarefas.map((t) => t.paiId).filter(Boolean));
  return tarefas.filter((t) => !pais.has(t.id) && t.fim && t.fim < hoje && t.progresso < 100).length;
}

export function calcularSaude(d: DadosSaude, L: Limiares = LIMIARES): Saude {
  const ativo = ["ativo", "suspenso", "rascunho"].includes(d.estado);

  // ---- Prazo
  const prazo: Dimensao = { cor: null, motivos: [] };
  const { real, planeado } = progressoWbs(d.tarefas, d.hoje);
  const spi = real != null && planeado ? Math.round((real / planeado) * 100) / 100 : null;
  const fimAtual = d.tarefas.reduce<string | null>((m, t) => (t.fim && (!m || t.fim > m) ? t.fim : m), null);
  const desvio = fimAtual && d.fimBaseline ? Math.round(dia(fimAtual) - dia(d.fimBaseline)) : null;
  const atrasadas = tarefasAtrasadas(d.tarefas, d.hoje);
  const cores: Cor[] = [];
  if (desvio != null) {
    if (desvio > L.prazoVermelhoDias) { cores.push("vermelho"); prazo.motivos.push(`Fim ${desvio} dias depois da baseline`); }
    else if (desvio >= L.prazoAmbarDias) { cores.push("ambar"); prazo.motivos.push(`Fim ${desvio} dia(s) depois da baseline`); }
    else cores.push("verde");
  }
  if (spi != null && planeado! >= 5) {
    if (spi < L.spiVermelho) { cores.push("vermelho"); prazo.motivos.push(`Progresso ${real}% contra ${planeado}% planeado (SPI ${spi.toFixed(2)})`); }
    else if (spi < L.spiAmbar) { cores.push("ambar"); prazo.motivos.push(`Progresso ${real}% contra ${planeado}% planeado (SPI ${spi.toFixed(2)})`); }
    else cores.push("verde");
  }
  if (atrasadas > 0) { cores.push("ambar"); prazo.motivos.push(`${atrasadas} tarefa(s) com fim ultrapassado e por concluir`); }
  if (ativo && d.fimPrevisto && d.fimPrevisto < d.hoje) { cores.push("vermelho"); prazo.motivos.push("Data de fim prevista do projeto já passou"); }
  prazo.cor = pior(...cores);

  // ---- Custo
  const custo: Dimensao = { cor: null, motivos: [] };
  if (d.custoReferencia && d.custoReferencia > 0 && d.custoPrevisao != null) {
    const pct = (d.custoPrevisao - d.custoReferencia) / d.custoReferencia;
    if (pct > L.custoVermelhoPct) custo.cor = "vermelho";
    else if (pct > L.custoAmbarPct) custo.cor = "ambar";
    else custo.cor = "verde";
    if (pct > L.custoAmbarPct) custo.motivos.push(`Previsão ${Math.round(pct * 100)}% acima do orçamento`);
  }

  // ---- Âmbito (change requests por decidir)
  const ambito: Dimensao = { cor: null, motivos: [] };
  if (d.tarefas.length || d.crPendentes > 0) {
    ambito.cor = d.crPendentes >= L.crPendentesVermelho ? "vermelho" : d.crPendentes >= L.crPendentesAmbar ? "ambar" : "verde";
    if (d.crPendentes) ambito.motivos.push(`${d.crPendentes} change request(s) por decidir`);
  }

  // ---- Global: pior das dimensões, agravado por riscos, ações e PDS
  const extra: Cor[] = [];
  const motivos: string[] = [];
  const criticos = d.riscosSeveridade.filter((s) => s >= L.riscoCritico).length;
  const altos = d.riscosSeveridade.filter((s) => s >= L.riscoAlto && s < L.riscoCritico).length;
  if (criticos) { extra.push("ambar"); motivos.push(`${criticos} risco(s) crítico(s) aberto(s)`); }
  else if (altos) motivos.push(`${altos} risco(s) alto(s) aberto(s)`);
  if (d.acoesVencidas >= L.acoesVencidasAmbar) { extra.push("ambar"); motivos.push(`${d.acoesVencidas} ações vencidas`); }
  else if (d.acoesVencidas) motivos.push(`${d.acoesVencidas} ação(ões) vencida(s)`);
  if (d.pdsEmAtraso) motivos.push("PDS em atraso");
  const base = pior(prazo.cor, custo.cor, ambito.cor);
  const global: Dimensao = {
    cor: base ? pior(base, ...extra) : extra.length ? pior(...extra) : null,
    motivos: [...prazo.motivos, ...custo.motivos, ...ambito.motivos, ...motivos],
  };
  return { global, prazo, custo, ambito, spi, progressoReal: real, progressoPlaneado: planeado, desvioDias: desvio };
}

/** Projeto "melancia": RAG declarado mais otimista do que o calculado. */
export function divergeDoDeclarado(declarado: Cor | null, calculado: Cor | null): boolean {
  if (!declarado || !calculado) return false;
  return ORDEM[calculado] > ORDEM[declarado];
}

// ---- Qualidade dos dados do projeto (o que impede o cálculo automático)
export interface DadosQualidade {
  fase: string;
  temGestor: boolean;
  temDatas: boolean;
  temWbs: boolean;
  temBaseline: boolean;
  temOrcamento: boolean;
  temPds: boolean;
}

export function lacunasDados(q: DadosQualidade): string[] {
  const depoisPlan = ["EXECUTE", "DELIVER", "FINISH"].includes(q.fase);
  const l: string[] = [];
  if (!q.temGestor) l.push("Sem gestor");
  if (!q.temDatas) l.push("Sem datas previstas");
  if (q.fase !== "START" && !q.temWbs) l.push("Sem WBS");
  if (depoisPlan && !q.temBaseline) l.push("Sem baseline");
  if (depoisPlan && !q.temOrcamento) l.push("Sem orçamento");
  if (depoisPlan && !q.temPds) l.push("Sem PDS");
  return l;
}
