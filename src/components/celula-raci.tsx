"use client";
import { useState } from "react";

export const COR_RACI: Record<string, string> = {
  A: "bg-slate-900 text-white border-slate-900",
  R: "bg-blue-600 text-white border-blue-600",
  C: "bg-blue-100 text-blue-900 border-blue-100",
  I: "bg-slate-100 text-slate-500 border-slate-100",
  "": "bg-white text-slate-300 border-slate-200 border-dashed",
};

/** Célula da matriz RACI: seletor nativo com a cor da letra escolhida. */
export default function CelulaRaci({ nome, valor, desativado, rotulo }: { nome: string; valor: string; desativado: boolean; rotulo: string }) {
  const [v, setV] = useState(valor);
  return (
    <select name={nome} value={v} onChange={(e) => setV(e.target.value)} disabled={desativado} aria-label={rotulo}
      className={`h-7 w-12 cursor-pointer appearance-none rounded-md border text-center text-sm font-semibold disabled:cursor-default ${COR_RACI[v]}`}
      style={{ textAlignLast: "center" }}>
      <option value=""></option><option>R</option><option>A</option><option>C</option><option>I</option>
    </select>
  );
}
