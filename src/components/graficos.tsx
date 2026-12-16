// Gráficos simples do dashboard, em SVG e CSS, renderizados no servidor (sem bibliotecas).
import type { ReactNode } from "react";
import { euros } from "@/lib/dominio";

export const COR_RAG_HEX = { verde: "#10b981", ambar: "#f59e0b", vermelho: "#ef4444", sem: "#cbd5e1" } as const;
type ChaveRag = keyof typeof COR_RAG_HEX;
export const NOME_CHAVE: Record<ChaveRag, string> = { verde: "Verde", ambar: "Âmbar", vermelho: "Vermelho", sem: "Sem dados" };

export function Kpi({ rotulo, valor, sub, tom = "slate" }: { rotulo: string; valor: ReactNode; sub?: ReactNode; tom?: "slate" | "azul" | "vermelho" | "ambar" | "verde" }) {
  const c = { slate: "text-slate-900", azul: "text-blue-700", vermelho: "text-red-600", ambar: "text-amber-600", verde: "text-emerald-600" }[tom];
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <p className="rounded-t-lg border-b border-slate-100 bg-slate-50 px-4 py-1.5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">{rotulo}</p>
      <p className={`px-4 pt-2 text-center text-4xl font-bold tabular-nums ${c}`}>{valor}</p>
      <p className="px-4 pb-3 text-center text-xs text-slate-500">{sub ?? " "}</p>
    </section>
  );
}

/** Semicírculo com a distribuição de RAG. */
export function GaugeRag({ contagens }: { contagens: Record<ChaveRag, number> }) {
  const ordem: ChaveRag[] = ["vermelho", "ambar", "verde", "sem"];
  const total = ordem.reduce((a, k) => a + contagens[k], 0);
  const r = 80, cx = 100, cy = 95, w = 28;
  let ang = Math.PI;
  const arcos = total ? ordem.filter((k) => contagens[k] > 0).map((k) => {
    const da = (contagens[k] / total) * Math.PI;
    const a0 = ang, a1 = ang - da; ang = a1;
    const p = (a: number, rr: number) => `${cx + rr * Math.cos(a)} ${cy - rr * Math.sin(a)}`;
    const big = da > Math.PI ? 1 : 0;
    const d = `M ${p(a0, r)} A ${r} ${r} 0 ${big} 1 ${p(a1, r)} L ${p(a1, r - w)} A ${r - w} ${r - w} 0 ${big} 0 ${p(a0, r - w)} Z`;
    return <path key={k} d={d} fill={COR_RAG_HEX[k]} stroke="white" strokeWidth={1.5}><title>{`${NOME_CHAVE[k]}: ${contagens[k]}`}</title></path>;
  }) : [<path key="v" d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="#e2e8f0" strokeWidth={w} />];
  return (
    <div>
      <svg viewBox="0 0 200 105" className="mx-auto w-full max-w-[260px]" role="img" aria-label="Distribuição do RAG">
        {arcos}
        <text x={cx} y={cy - 8} textAnchor="middle" className="fill-slate-900 text-[22px] font-bold">{total}</text>
        <text x={cx} y={cy + 6} textAnchor="middle" className="fill-slate-500 text-[9px]">projetos</text>
      </svg>
      <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs text-slate-600">
        {ordem.map((k) => <span key={k} className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COR_RAG_HEX[k] }} />{NOME_CHAVE[k]} <strong>{contagens[k]}</strong></span>)}
      </div>
    </div>
  );
}

/** Resumo de estado por dimensão: barra empilhada verde/âmbar/vermelho/sem dados. */
export function ResumoEstado({ linhas }: { linhas: { nome: string; contagens: Record<ChaveRag, number> }[] }) {
  return (
    <div className="space-y-2.5">
      {linhas.map((l) => {
        const total = Object.values(l.contagens).reduce((a, b) => a + b, 0) || 1;
        return (
          <div key={l.nome}>
            <div className="mb-0.5 flex justify-between text-xs"><span className="font-medium text-slate-700">{l.nome}</span>
              <span className="tabular-nums text-slate-500">{l.contagens.verde} · {l.contagens.ambar} · {l.contagens.vermelho}{l.contagens.sem ? ` · ${l.contagens.sem} s/d` : ""}</span></div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
              {(["verde", "ambar", "vermelho", "sem"] as const).map((k) => l.contagens[k] > 0 && (
                <div key={k} title={`${NOME_CHAVE[k]}: ${l.contagens[k]}`} style={{ width: `${(l.contagens[k] / total) * 100}%`, background: COR_RAG_HEX[k] }} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Barra horizontal empilhada por categoria, com legenda. */
export function BarraCategorias({ itens }: { itens: { nome: string; valor: number; cor: string; claro?: boolean }[] }) {
  const total = itens.reduce((a, i) => a + i.valor, 0);
  if (!total) return <p className="text-sm text-slate-500">Sem dados.</p>;
  return (
    <div>
      <div className="flex h-9 overflow-hidden rounded">
        {itens.filter((i) => i.valor > 0).map((i) => (
          <div key={i.nome} title={`${i.nome}: ${i.valor}`} className={`flex items-center justify-center text-xs font-semibold ${i.claro ? "text-slate-600" : "text-white"}`}
            style={{ width: `${(i.valor / total) * 100}%`, background: i.cor }}>{i.valor}</div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {itens.map((i) => <span key={i.nome} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: i.cor }} />{i.nome}</span>)}
      </div>
    </div>
  );
}

/** Orçamento vs real (e previsão) por grupo, em barras horizontais emparelhadas. */
export function OrcamentoVsReal({ grupos }: { grupos: { nome: string; orcamento: number; real: number; previsao: number }[] }) {
  const max = Math.max(1, ...grupos.flatMap((g) => [g.orcamento, g.real, g.previsao]));
  if (!grupos.length) return <p className="text-sm text-slate-500">Sem linhas de custo.</p>;
  return (
    <div className="space-y-3">
      {grupos.map((g) => (
        <div key={g.nome} className="grid grid-cols-[140px_1fr] items-center gap-3 text-xs">
          <span className="truncate text-right font-medium text-slate-700" title={g.nome}>{g.nome}</span>
          <div className="space-y-0.5">
            {([["Orçamento", g.orcamento, "#a7f3d0"], ["Real", g.real, "#059669"], ["Previsão", g.previsao, g.previsao > g.orcamento ? "#ef4444" : "#64748b"]] as const).map(([n, v, c]) => (
              <div key={n} className="flex items-center gap-2" title={`${n}: ${euros(v)}`}>
                <div className="h-2.5 rounded-sm" style={{ width: `${(v / max) * 85}%`, background: c, minWidth: v ? 2 : 0 }} />
                <span className="whitespace-nowrap tabular-nums text-slate-500">{euros(v)}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="flex gap-4 pl-[152px] text-xs text-slate-600">
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-4 rounded-sm bg-emerald-200" />Orçamento</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-4 rounded-sm bg-emerald-600" />Real</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-4 rounded-sm bg-slate-500" />Previsão (vermelho se acima do orçamento)</span>
      </div>
    </div>
  );
}

export function Painel({ titulo, children, className, acoes }: { titulo: string; children: ReactNode; className?: string; acoes?: ReactNode }) {
  return (
    <section className={`rounded-lg border border-slate-200 bg-white shadow-sm ${className ?? ""}`}>
      <div className="flex items-center justify-between rounded-t-lg border-b border-slate-100 bg-slate-50 px-4 py-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600">{titulo}</h2>{acoes}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
