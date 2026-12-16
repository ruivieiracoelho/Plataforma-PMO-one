// Cálculos do Gantt (funções puras, testadas em gantt.test.ts).

export type EstadoTarefa = "concluida" | "em_curso" | "por_iniciar" | "atrasada";

export const NOME_ESTADO: Record<EstadoTarefa, string> = {
  concluida: "Concluída", em_curso: "Em curso", por_iniciar: "Por iniciar", atrasada: "Atrasada",
};

const DIA = 86_400_000;
const t = (iso: string) => Date.parse(iso + "T00:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function estadoTarefa(x: { inicio: string | null; fim: string | null; progresso: number }, hoje: string): EstadoTarefa {
  if (x.progresso >= 100) return "concluida";
  if (x.fim && x.fim < hoje) return "atrasada";
  if (x.progresso > 0 || (x.inicio && x.inicio <= hoje)) return "em_curso";
  return "por_iniciar";
}

export interface Mes { rotulo: string; inicio: string; esquerda: number; largura: number }
export interface Escala { inicio: string; fim: string; dias: number; meses: Mes[] }

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Escala do 1.º dia do mês da data mais cedo ao último dia do mês da data mais tarde. */
export function escala(datas: (string | null | undefined)[]): Escala | null {
  const v = datas.filter((d): d is string => !!d).sort();
  if (!v.length) return null;
  const [a0, m0] = v[0].split("-").map(Number);
  const [a1, m1] = v[v.length - 1].split("-").map(Number);
  const ini = Date.UTC(a0, m0 - 1, 1), fim = Date.UTC(a1, m1, 0);
  const dias = Math.round((fim - ini) / DIA) + 1;
  const meses: Mes[] = [];
  for (let a = a0, m = m0 - 1; Date.UTC(a, m, 1) <= fim; m++, m === 12 && ((m = 0), a++)) {
    const s = Date.UTC(a, m, 1), e = Date.UTC(a, m + 1, 0);
    meses.push({
      rotulo: `${MESES[m]}${m === 0 || meses.length === 0 ? " " + a : ""}`,
      inicio: iso(s),
      esquerda: ((s - ini) / DIA / dias) * 100,
      largura: ((e - s) / DIA + 1) / dias * 100,
    });
  }
  return { inicio: iso(ini), fim: iso(fim), dias, meses };
}

/** Posição em % de uma barra [inicio, fim] (inclusive) na escala. */
export function posicao(e: Escala, inicio: string, fim: string): { esquerda: number; largura: number } {
  const i = (t(inicio) - t(e.inicio)) / DIA;
  const d = (t(fim) - t(inicio)) / DIA + 1;
  return { esquerda: (i / e.dias) * 100, largura: Math.max(0.4, (d / e.dias) * 100) };
}

export function posicaoDia(e: Escala, dia: string): number | null {
  if (dia < e.inicio || dia > e.fim) return null;
  return (((t(dia) - t(e.inicio)) / DIA + 0.5) / e.dias) * 100;
}

export interface Dep { predecessoraId: string; sucessoraId: string }

/** Acrescentar pred → suc cria um ciclo? (há caminho suc → … → pred nas dependências existentes) */
export function criaCiclo(deps: Dep[], pred: string, suc: string): boolean {
  if (pred === suc) return true;
  const visto = new Set<string>();
  const pilha = [suc];
  while (pilha.length) {
    const x = pilha.pop()!;
    if (x === pred) return true;
    if (visto.has(x)) continue;
    visto.add(x);
    for (const d of deps) if (d.predecessoraId === x) pilha.push(d.sucessoraId);
  }
  return false;
}

/** Dependência fim-início violada: a sucessora começa antes (ou no dia) do fim da predecessora. */
export function violaDependencia(predFim: string | null, sucInicio: string | null): boolean {
  return !!predFim && !!sucInicio && sucInicio <= predFim;
}
