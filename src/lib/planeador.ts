// Planeador diário de capacidade: horas livres por pessoa e por dia e barras das alocações.
import { capacidadeHoras, procuraHoras, type AusenciaCalc, type RecursoCalc } from "./dominio";

export interface AlocPlaneador { id: string; recursoId: string | null; inicio: string; fim: string; percentagem: number; rotulo: string; projetoId: string }
export interface DiaPlaneador { dia: string; util: boolean; capacidade: number; alocado: number; livre: number }
export interface BarraPlaneador { aloc: AlocPlaneador; de: number; ate: number; faixa: number } // índices de dia, inclusive

const somar = (iso: string, n: number) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function diasDoPlaneador(de: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => somar(de, i));
}

export function linhaPlaneador(r: RecursoCalc, alocs: AlocPlaneador[], aus: AusenciaCalc[], dias: string[]) {
  const minhas = alocs.filter((a) => a.recursoId === r.id && a.fim >= dias[0] && a.inicio <= dias[dias.length - 1]);
  const celulas: DiaPlaneador[] = dias.map((d) => {
    const w = new Date(d + "T00:00:00Z").getUTCDay();
    const util = w !== 0 && w !== 6;
    const p = { inicio: d, fim: d, rotulo: d };
    const capacidade = util ? capacidadeHoras(r, aus, p) : 0;
    const alocado = util ? minhas.reduce((t, a) => t + procuraHoras(a, Number(r.horasSemana), aus, p), 0) : 0;
    return { dia: d, util, capacidade, alocado, livre: capacidade - alocado };
  });
  // Faixas sem sobreposição visual
  const fimFaixa: number[] = [];
  const barras: BarraPlaneador[] = minhas.sort((a, b) => a.inicio.localeCompare(b.inicio)).map((a) => {
    const de = Math.max(0, dias.indexOf(a.inicio) >= 0 ? dias.indexOf(a.inicio) : 0);
    const iFim = dias.indexOf(a.fim);
    const ate = iFim >= 0 ? iFim : dias.length - 1;
    let faixa = fimFaixa.findIndex((f) => f < de);
    if (faixa < 0) { faixa = fimFaixa.length; fimFaixa.push(ate); } else fimFaixa[faixa] = ate;
    return { aloc: a, de, ate, faixa };
  });
  const capTotal = celulas.reduce((t, c) => t + c.capacidade, 0);
  const alocTotal = celulas.reduce((t, c) => t + c.alocado, 0);
  return { celulas, barras, faixas: Math.max(1, fimFaixa.length), capTotal, alocTotal, livreTotal: capTotal - alocTotal };
}
