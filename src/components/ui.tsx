import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { COR_FASE, type Fase } from "@/lib/dominio";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Botao({ variante = "primario", className, ...p }: ComponentProps<"button"> & { variante?: "primario" | "secundario" | "perigo" | "fantasma" }) {
  const v = {
    primario: "bg-slate-900 text-white hover:bg-slate-700",
    secundario: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
    perigo: "bg-red-600 text-white hover:bg-red-700",
    fantasma: "text-slate-700 hover:bg-slate-100",
  }[variante];
  return <button {...p} className={cx("inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50", v, className)} />;
}

export function LinkBotao({ variante = "primario", className, ...p }: ComponentProps<typeof Link> & { variante?: "primario" | "secundario" }) {
  const v = variante === "primario" ? "bg-slate-900 text-white hover:bg-slate-700" : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50";
  return <Link {...p} className={cx("inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium", v, className)} />;
}

export function Campo({ rotulo, children, ajuda }: { rotulo: string; children: ReactNode; ajuda?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{rotulo}</span>
      {children}
      {ajuda && <span className="mt-1 block text-xs text-slate-500">{ajuda}</span>}
    </label>
  );
}

const base = "rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200";
const largura = (c?: string) => (c && /(^|\s)w-/.test(c) ? "" : "w-full");
export const Entrada = (p: ComponentProps<"input">) => <input {...p} className={cx(base, largura(p.className), p.className)} />;
export const AreaTexto = (p: ComponentProps<"textarea">) => <textarea rows={4} {...p} className={cx(base, largura(p.className), p.className)} />;
export const Selecao = (p: ComponentProps<"select">) => <select {...p} className={cx(base, largura(p.className), p.className)} />;

export function Cartao({ titulo, acoes, children, className }: { titulo?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-lg border border-slate-200 bg-white p-4 shadow-sm", className)}>
      {(titulo || acoes) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {titulo && <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>}
          {acoes}
        </div>
      )}
      {children}
    </section>
  );
}

export function Etiqueta({ children, cor = "slate" }: { children: ReactNode; cor?: "slate" | "verde" | "ambar" | "vermelho" | "azul" }) {
  const c = {
    slate: "bg-slate-100 text-slate-700",
    verde: "bg-emerald-100 text-emerald-800",
    ambar: "bg-amber-100 text-amber-800",
    vermelho: "bg-red-100 text-red-800",
    azul: "bg-blue-100 text-blue-800",
  }[cor];
  return <span className={cx("inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium", c)}>{children}</span>;
}

export const NOME_RAG = { verde: "Verde", ambar: "Âmbar", vermelho: "Vermelho" } as const;
export function Rag({ valor }: { valor: "verde" | "ambar" | "vermelho" | null | undefined }) {
  if (!valor) return <Etiqueta>Sem PDS</Etiqueta>;
  const cor = { verde: "bg-emerald-500", ambar: "bg-amber-400", vermelho: "bg-red-500" }[valor];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
      <span className={cx("inline-block h-2.5 w-2.5 rounded-full", cor)} aria-hidden />
      {NOME_RAG[valor]}
    </span>
  );
}

export function FaseEtiqueta({ fase }: { fase: Fase }) {
  return <span className="inline-flex rounded px-1.5 py-0.5 text-xs font-semibold text-white" style={{ background: COR_FASE[fase] }}>{fase}</span>;
}

export function Tabela({ cabecalho, children, vazio }: { cabecalho: ReactNode[]; children: ReactNode; vazio?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
          <tr>{cabecalho.map((c, i) => <th key={i} className="px-2 py-2 font-medium">{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
      {vazio && <p className="px-2 py-4 text-sm text-slate-500">Sem registos.</p>}
    </div>
  );
}

export function Aviso({ tipo = "erro", children }: { tipo?: "erro" | "ok" | "info"; children: ReactNode }) {
  const c = { erro: "border-red-200 bg-red-50 text-red-800", ok: "border-emerald-200 bg-emerald-50 text-emerald-800", info: "border-blue-200 bg-blue-50 text-blue-800" }[tipo];
  return <div role={tipo === "erro" ? "alert" : "status"} className={cx("rounded-md border px-3 py-2 text-sm", c)}>{children}</div>;
}

export function Titulo({ children, sub, acoes }: { children: ReactNode; sub?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{children}</h1>
        {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
      </div>
      {acoes && <div className="flex gap-2">{acoes}</div>}
    </div>
  );
}

export function dataPT(d: string | Date | null | undefined): string {
  if (!d) return "—";
  const x = typeof d === "string" ? new Date(d.length === 10 ? d + "T00:00:00Z" : d) : d;
  return x.toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" });
}
export function dataHoraPT(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "short", timeStyle: "short" });
}
export { cx };
