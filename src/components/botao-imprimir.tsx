"use client";
export default function BotaoImprimir({ rotulo = "Imprimir / PDF" }: { rotulo?: string }) {
  return <button type="button" onClick={() => window.print()} className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700">{rotulo}</button>;
}
