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
