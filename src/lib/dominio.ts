// Regras de domínio puras (sem acesso a base de dados), testadas em dominio.test.ts.

export const FASES = ["START", "PLAN", "EXECUTE", "DELIVER", "FINISH"] as const;
export type Fase = (typeof FASES)[number];

export const NOMES_GATE: Record<Fase, string> = {
  START: "Gate 1 · Aprovação para planeamento",
  PLAN: "Gate 2 · Aprovação do plano e baseline",
  EXECUTE: "Gate 3 · Pronto para entrega",
  DELIVER: "Gate 4 · Aceitação e fim da estabilização",
  FINISH: "Gate 5 · Encerramento",
};

export const DESCRICAO_FASE: Record<Fase, string> = {
  START: "Início e preparação",
  PLAN: "Planeamento",
  EXECUTE: "Execução e controlo",
  DELIVER: "Entrega",
  FINISH: "Encerramento",
};

/** Cores por defeito das fases (roadmap). Escolhidas para contraste entre si e com texto branco. */
export const COR_FASE: Record<Fase, string> = {
  START: "#2563eb",
  PLAN: "#7c3aed",
  EXECUTE: "#ea580c",
  DELIVER: "#0d9488",
  FINISH: "#64748b",
};

/** Aprovadores por defeito (decisão D9 recomendada): PMO sempre; Sponsor em START e PLAN. */
export function aprovadoresPorDefeito(fase: Fase): string[] {
  return fase === "START" || fase === "PLAN" ? ["pmo", "sponsor"] : ["pmo"];
}

export function formatarCodigo(numero: number): string {
  if (!Number.isInteger(numero) || numero < 1 || numero > 9999) {
    throw new Error("Número de projeto fora do intervalo 1–9999");
  }
  return `PRJ.${String(numero).padStart(4, "0")}`;
}

export function assuntoEmail(codigo: string, nome: string, assunto = "Assunto"): string {
  return `[${codigo} - ${nome}] ${assunto}`;
}

/** Nome de documento: PRJ.0132.Nome.TIPO.ext (nome sem espaços nem acentos). */
export function nomeDocumento(codigo: string, nome: string, tipo: string, ext: string): string {
  const limpo = nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "")
    .slice(0, 40);
  return `${codigo}.${limpo}.${tipo.toUpperCase()}.${ext.replace(/^\./, "")}`;
}

export function faseSeguinte(fase: Fase): Fase | null {
  const i = FASES.indexOf(fase);
  return i < FASES.length - 1 ? FASES[i + 1] : null;
}

// ---------- RACI ----------
export type LetraRaci = "R" | "A" | "C" | "I";

export interface ValidacaoRaci {
  valida: boolean;
  erros: string[];
}

/** Regra da metodologia: exatamente um Accountable por atividade; pelo menos um Responsible. */
export function validarAtividadeRaci(letras: LetraRaci[]): ValidacaoRaci {
  const erros: string[] = [];
  const nA = letras.filter((l) => l === "A").length;
  if (nA === 0) erros.push("Falta o Accountable (A).");
  if (nA > 1) erros.push("Só pode existir um Accountable (A) por atividade.");
  if (!letras.includes("R")) erros.push("Falta pelo menos um Responsible (R).");
  return { valida: erros.length === 0, erros };
}

/** Pode atribuir-se a letra sem violar a regra do Accountable único? */
export function podeAtribuirLetra(letrasAtuaisDosOutros: LetraRaci[], nova: LetraRaci): boolean {
  return !(nova === "A" && letrasAtuaisDosOutros.includes("A"));
}

// ---------- Riscos ----------
export function severidade(probabilidade: number, impacto: number): number {
  return probabilidade * impacto;
}

export function nivelSeveridade(s: number): "baixa" | "media" | "alta" {
  if (s >= 15) return "alta";
  if (s >= 8) return "media";
  return "baixa";
}

// ---------- Stakeholders ----------
export function quadrantePoderInteresse(poder: number, interesse: number): string {
  const p = poder >= 3;
  const i = interesse >= 3;
  if (p && i) return "Gerir de perto";
  if (p && !i) return "Manter satisfeito";
  if (!p && i) return "Manter informado";
  return "Monitorizar";
}

// ---------- Gates ----------
export type Decisao = "aprovado" | "aprovado_condicoes" | "rejeitado";

/**
 * Resultado de um gate dada a lista de papéis aprovadores e as decisões da ronda atual.
 * Rejeição de qualquer aprovador rejeita; todos aprovados → aprovado (com condições se algum assim decidiu).
 */
export function resultadoGate(
  papeis: string[],
  decisoes: { papel: string; decisao: Decisao }[],
): "pendente" | "aprovado" | "aprovado_condicoes" | "rejeitado" {
  if (decisoes.some((d) => d.decisao === "rejeitado")) return "rejeitado";
  const decididos = new Set(decisoes.map((d) => d.papel));
  if (!papeis.every((p) => decididos.has(p))) return "pendente";
  return decisoes.some((d) => d.decisao === "aprovado_condicoes") ? "aprovado_condicoes" : "aprovado";
}

// ---------- PDS ----------
export const PERIODICIDADE_PDS_DIAS = 14; // [Pressuposto] quinzenal (D12)

export function pdsEmAtraso(ultimoPds: Date | null, hoje: Date, inicioExecucao: Date | null): boolean {
  const ref = ultimoPds ?? inicioExecucao;
  if (!ref) return false;
  const dias = Math.floor((hoje.getTime() - ref.getTime()) / 86_400_000);
  return dias > PERIODICIDADE_PDS_DIAS;
}

// ---------- Roadmap ----------
export interface FaseDatas {
  tipo: Fase;
  inicioPrevisto: string | null;
  fimPrevisto: string | null;
  inicioReal: string | null;
  fimReal: string | null;
}

export interface Segmento {
  tipo: Fase;
  inicio: string;
  fim: string;
  real: boolean; // concluída (datas reais) vs prevista
  atual: boolean;
}

/**
 * Segmentos da barra do roadmap: fases concluídas com datas reais; fase atual com início real
 * (se existir) e fim previsto; fases futuras com datas previstas. Fases sem datas são omitidas.
 */
export function segmentosRoadmap(fases: FaseDatas[], faseAtual: Fase, encerrado = false): Segmento[] {
  const iAtual = FASES.indexOf(faseAtual);
  const out: Segmento[] = [];
  for (const f of [...fases].sort((a, b) => FASES.indexOf(a.tipo) - FASES.indexOf(b.tipo))) {
    const i = FASES.indexOf(f.tipo);
    const concluida = i < iAtual || (encerrado && i === iAtual);
    const inicio = (concluida || i === iAtual ? f.inicioReal : null) ?? f.inicioPrevisto;
    const fim = (concluida ? f.fimReal : null) ?? f.fimPrevisto;
    if (!inicio || !fim) continue;
    out.push({ tipo: f.tipo, inicio, fim: fim < inicio ? inicio : fim, real: concluida, atual: i === iAtual && !encerrado });
  }
  return out;
}

/** Distribui as datas previstas das 5 fases de forma igual entre início e fim (ponto de partida editável). */
export function distribuirFases(inicio: string, fim: string): { tipo: Fase; inicio: string; fim: string }[] {
  const a = new Date(inicio + "T00:00:00Z").getTime();
  const b = new Date(fim + "T00:00:00Z").getTime();
  if (!(b > a)) throw new Error("A data de fim tem de ser posterior à de início");
  const passo = (b - a) / FASES.length;
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  return FASES.map((tipo, i) => ({
    tipo,
    inicio: iso(a + Math.round(passo * i / 86_400_000) * 86_400_000),
    fim: iso(i === FASES.length - 1 ? b : a + Math.round(passo * (i + 1) / 86_400_000) * 86_400_000 - 86_400_000),
  }));
}

// ---------- Finanças, benefícios e scoring (V2/V3) ----------
const n = (v: string | number | null | undefined) => (v == null || v === "" ? 0 : Number(v));

/** ROI = (benefícios quantitativos financeiros no horizonte − custo total) / custo total. null se custo = 0. */
export function roi(beneficioAnual: number, horizonteAnos: number, custoTotal: number): number | null {
  if (custoTotal <= 0) return null;
  return (beneficioAnual * horizonteAnos - custoTotal) / custoTotal;
}

export interface LinhaFin { natureza: string; orcado: string | number; real: string | number; previsao: string | number }
export function totaisFinanceiros(linhas: LinhaFin[]) {
  const t = { orcado: 0, real: 0, previsao: 0, capex: 0, opex: 0 };
  for (const l of linhas) {
    t.orcado += n(l.orcado); t.real += n(l.real); t.previsao += n(l.previsao);
    if (l.natureza === "capex") t.capex += n(l.orcado); else t.opex += n(l.orcado);
  }
  return { ...t, desvio: t.previsao - t.orcado, desvioPct: t.orcado ? (t.previsao - t.orcado) / t.orcado : null };
}

/** Score ponderado 0–100: Σ(valor/5 × peso) / Σpesos × 100. Critérios sem valor contam 0. */
export function scorePonderado(criterios: { id: string; peso: number }[], valores: Record<string, number>): number {
  const somaPesos = criterios.reduce((a, c) => a + c.peso, 0);
  if (!somaPesos) return 0;
  const s = criterios.reduce((a, c) => a + ((valores[c.id] ?? 0) / 5) * c.peso, 0);
  return Math.round((s / somaPesos) * 1000) / 10;
}

/** Desvio de prazo em dias entre fim atual previsto e fim na baseline (positivo = atraso). */
export function desvioDias(fimAtual: string | null, fimBaseline: string | null): number | null {
  if (!fimAtual || !fimBaseline) return null;
  return Math.round((Date.parse(fimAtual) - Date.parse(fimBaseline)) / 86_400_000);
}

/** Próximo código WBS: filho de "1.2" com irmãos ["1.2.1","1.2.3"] → "1.2.4". Raiz sem pai: "N". */
export function proximoCodigoWbs(codigoPai: string | null, irmaos: string[]): string {
  const ultimos = irmaos.map((c) => Number(c.split(".").at(-1))).filter((x) => Number.isFinite(x));
  const prox = (ultimos.length ? Math.max(...ultimos) : 0) + 1;
  return codigoPai ? `${codigoPai}.${prox}` : String(prox);
}

export function compararWbs(a: string, b: string): number {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? -1) !== (y[i] ?? -1)) return (x[i] ?? -1) - (y[i] ?? -1);
  }
  return 0;
}

export function euros(v: number | string | null | undefined): string {
  return n(v).toLocaleString("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
}

export const dataISO = (d: Date) => d.toISOString().slice(0, 10);

export const NOMES_TIPO_DOC: Record<string, string> = {
  CHR: "Project Charter", DRN: "Documento de Requisitos de Negócio", RFP: "Caderno de Encargos / RFP", PRP: "Proposta de fornecedor",
  PLN: "Plano / calendário", KOF: "Kick-off", PDS: "Ponto de situação", ATA: "Ata de reunião", CR: "Change request",
  TST: "Plano / relatório de testes", FRM: "Formação", ACE: "Auto de aceitação", FCH: "Relatório de fecho", OUT: "Outro",
};

// ---------- Capacidade (V4) ----------
export type Granularidade = "semana" | "mes";
export interface Periodo { inicio: string; fim: string; rotulo: string }
export interface AusenciaCalc { recursoId: string | null; inicio: string; fim: string; horasDia: string | number | null }
export interface RecursoCalc { id: string; horasSemana: string | number; percentProjetos: number }
export interface AlocacaoCalc { recursoId: string | null; inicio: string; fim: string; percentagem: number }

/** Semana de referência para perfis genéricos [Pressuposto: 40 h]. */
export const HORAS_SEMANA_PADRAO = 40;

const diaUTC = (iso: string) => new Date(iso + "T00:00:00Z");
const isoUTC = (d: Date) => d.toISOString().slice(0, 10);
const somarDias = (iso: string, n: number) => { const d = diaUTC(iso); d.setUTCDate(d.getUTCDate() + n); return isoUTC(d); };

/** Segunda-feira da semana de uma data. */
export function inicioSemana(iso: string): string {
  const d = diaUTC(iso); const w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return isoUTC(d);
}

/** Dias úteis (seg-sex) entre duas datas, inclusive. */
export function diasUteis(inicio: string, fim: string): string[] {
  const r: string[] = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) { const w = diaUTC(d).getUTCDay(); if (w !== 0 && w !== 6) r.push(d); }
  return r;
}

export function periodos(de: string, n: number, gran: Granularidade): Periodo[] {
  const r: Periodo[] = [];
  if (gran === "semana") {
    let s = inicioSemana(de);
    for (let i = 0; i < n; i++) {
      const f = somarDias(s, 6);
      r.push({ inicio: s, fim: f, rotulo: `${s.slice(8, 10)}/${s.slice(5, 7)}` });
      s = somarDias(s, 7);
    }
  } else {
    let [a, m] = de.slice(0, 7).split("-").map(Number);
    for (let i = 0; i < n; i++) {
      const ini = `${a}-${String(m).padStart(2, "0")}-01`;
      const fim = isoUTC(new Date(Date.UTC(a, m, 0)));
      r.push({ inicio: ini, fim, rotulo: `${String(m).padStart(2, "0")}/${String(a).slice(2)}` });
      m++; if (m > 12) { m = 1; a++; }
    }
  }
  return r;
}

/** Horas de ausência num dia para um recurso (feriados globais contam para todos). Dia inteiro = Infinity. */
function horasAusencia(dia: string, recursoId: string | null, aus: AusenciaCalc[]): number {
  let h = 0;
  for (const a of aus) {
    if ((a.recursoId === null || a.recursoId === recursoId) && a.inicio <= dia && dia <= a.fim) {
      if (a.horasDia === null || a.horasDia === "") return Infinity;
      h += Number(a.horasDia);
    }
  }
  return h;
}

/** Horas disponíveis para projetos no período: (horas/dia - ausências) x % para projetos. */
export function capacidadeHoras(r: RecursoCalc, aus: AusenciaCalc[], p: Periodo): number {
  const hDia = Number(r.horasSemana) / 5;
  let t = 0;
  for (const d of diasUteis(p.inicio, p.fim)) t += Math.max(0, hDia - horasAusencia(d, r.id, aus));
  return (t * r.percentProjetos) / 100;
}

/** Horas pedidas por uma alocação no período (dias úteis sem feriados globais). */
export function procuraHoras(a: AlocacaoCalc, horasSemana: number, aus: AusenciaCalc[], p: Periodo): number {
  const ini = a.inicio > p.inicio ? a.inicio : p.inicio;
  const fim = a.fim < p.fim ? a.fim : p.fim;
  if (ini > fim) return 0;
  const globais = aus.filter((x) => x.recursoId === null);
  const dias = diasUteis(ini, fim).filter((d) => horasAusencia(d, null, globais) !== Infinity).length;
  return (dias * (horasSemana / 5) * a.percentagem) / 100;
}

export type NivelCarga = "vazio" | "sub" | "ok" | "alerta" | "sobre";
/** Limiares [Pressuposto]: <50% sub, 50-100% ok, 100-110% alerta, >110% sobre. */
export function nivelCarga(procura: number, capacidade: number): NivelCarga {
  if (capacidade <= 0) return procura > 0 ? "sobre" : "vazio";
  const p = (procura / capacidade) * 100;
  if (p > 110) return "sobre";
  if (p > 100) return "alerta";
  if (p >= 50) return "ok";
  return "sub";
}

export function competencias(txt: string | null): string[] {
  return (txt ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

// ---------- Procurement (V5) ----------
export type RespostaRfp = "ootb" | "configuracao" | "customizacao" | "terceiros" | "nao_cumpre";
export const NOMES_RESPOSTA: Record<RespostaRfp, string> = { ootb: "OOTB", configuracao: "Configuração", customizacao: "Customização", terceiros: "3rd party", nao_cumpre: "Não cumpre" };
/** Pontos por tipo de resposta [Pressuposto]: OOTB 3, Configuração 2, Customização 1, 3rd party 1, Não cumpre 0. Mandatórios valem a dobrar. */
const PONTOS: Record<RespostaRfp, number> = { ootb: 3, configuracao: 2, customizacao: 1, terceiros: 1, nao_cumpre: 0 };
export function avaliarFornecedor(reqs: { id: string; mandatorio: boolean }[], respostas: Map<string, RespostaRfp>) {
  let respondidos = 0, cobertos = 0, mandFalhados = 0, pontos = 0, max = 0;
  for (const r of reqs) {
    const peso = r.mandatorio ? 2 : 1;
    max += 3 * peso;
    const x = respostas.get(r.id);
    if (!x) { if (r.mandatorio) mandFalhados++; continue; }
    respondidos++;
    if (x !== "nao_cumpre") cobertos++; else if (r.mandatorio) mandFalhados++;
    pontos += PONTOS[x] * peso;
  }
  const pct = (a: number) => (reqs.length ? Math.round((a / reqs.length) * 100) : 0);
  return { pctResposta: pct(respondidos), pctCobertura: pct(cobertos), mandFalhados, score: max ? Math.round((pontos / max) * 100) : 0 };
}
