import { COR_FASE, FASES, compararWbs, type Fase } from "@/lib/dominio";
import { NOME_ESTADO, escala, estadoTarefa, posicao, posicaoDia, violaDependencia, type Dep, type EstadoTarefa } from "@/lib/gantt";
import { dataPT } from "@/components/ui";

export interface TarefaGantt {
  id: string; paiId: string | null; codigoWbs: string; nome: string; responsavel: string | null;
  inicio: string | null; fim: string | null; progresso: number; marco: boolean;
}
export interface FaseGantt { tipo: Fase; inicio: string | null; fim: string | null; real: boolean }

const ESTILO_ESTADO: Record<EstadoTarefa, string> = {
  concluida: "bg-emerald-100 text-emerald-800",
  em_curso: "bg-blue-100 text-blue-800",
  por_iniciar: "bg-slate-100 text-slate-600",
  atrasada: "bg-red-100 text-red-800",
};

/** Gantt do projeto: fases no topo, pacotes da WBS como grupos coloridos, marcos, baseline e linha de hoje. */
const ALTURA_LINHA = 33; // h-8 + border-b

export default function Gantt({ tarefas, fases, baseline, hoje, dependencias = [] }: {
  tarefas: TarefaGantt[]; fases: FaseGantt[]; baseline?: Map<string, { inicio: string | null; fim: string | null }>; hoje: string; dependencias?: Dep[];
}) {
  const ord = [...tarefas].sort((a, b) => compararWbs(a.codigoWbs, b.codigoWbs));
  const e = escala([...ord.flatMap((t) => [t.inicio, t.fim]), ...fases.flatMap((f) => [f.inicio, f.fim]), hoje]);
  if (!e) return <p className="text-sm text-slate-500">Defina datas nas tarefas ou nas fases para ver o Gantt.</p>;
  const raizes = ord.filter((t) => !t.paiId);
  const corDe = new Map<string, string>();
  raizes.forEach((r, i) => corDe.set(r.id, COR_FASE[FASES[i % FASES.length]]));
  const raizDe = (t: TarefaGantt): TarefaGantt => {
    let x = t;
    while (x.paiId) { const p = ord.find((y) => y.id === x.paiId); if (!p) break; x = p; }
    return x;
  };
  const temFilhos = new Set(ord.map((t) => t.paiId).filter(Boolean));
  const xHoje = posicaoDia(e, hoje);
  const fasesComDatas = fases.filter((f) => f.inicio && f.fim);
  // Setas das dependências fim-início: do fim da predecessora ao início da sucessora
  const desloc = fasesComDatas.length ? 1 : 0;
  const linhaDe = new Map(ord.map((t, i) => [t.id, i + desloc]));
  const porId = new Map(ord.map((t) => [t.id, t]));
  const setas = dependencias.flatMap((d) => {
    const a = porId.get(d.predecessoraId), b = porId.get(d.sucessoraId);
    if (!a?.inicio || !a.fim || !b?.inicio || !b.fim) return [];
    const pa = posicao(e, a.inicio, a.fim), pb = posicao(e, b.inicio, b.fim);
    const x1 = pa.esquerda + pa.largura, x2 = b.marco ? pb.esquerda + pb.largura : pb.esquerda;
    const y1 = linhaDe.get(a.id)! * ALTURA_LINHA + 16, y2 = linhaDe.get(b.id)! * ALTURA_LINHA + 16;
    return [{ chave: `${a.id}-${b.id}`, x1, x2, y1, y2, viola: violaDependencia(a.fim, b.inicio), titulo: `${a.nome} → ${b.nome}` }];
  });
  const alturaTotal = (ord.length + desloc) * ALTURA_LINHA;

  const grelha = e.meses.map((m) => <div key={m.inicio} className="absolute inset-y-0 border-l border-slate-100" style={{ left: `${m.esquerda}%` }} />);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[900px]">
        {/* Cabeçalho */}
        <div className="grid grid-cols-[300px_1fr] border-b border-slate-200 text-xs font-medium text-slate-500">
          <div className="px-2 py-2">Tarefa</div>
          <div className="relative h-8">
            {e.meses.map((m) => (
              <div key={m.inicio} className="absolute inset-y-0 flex items-center border-l border-slate-200 pl-1.5 capitalize" style={{ left: `${m.esquerda}%`, width: `${m.largura}%` }}>
                {m.largura > 3 ? m.rotulo : ""}
              </div>
            ))}
            {xHoje != null && <div className="absolute -bottom-px top-0 flex -translate-x-1/2 items-start" style={{ left: `${xHoje}%` }}><span className="rounded bg-red-600 px-1 text-[10px] font-semibold text-white">Hoje</span></div>}
          </div>
        </div>

        <div className="relative">
          {/* Linha de hoje sobre todas as linhas */}
          {xHoje != null && (
            <div className="pointer-events-none absolute inset-y-0 left-[300px] right-0 z-10">
              <div className="absolute inset-y-0 w-px bg-red-500" style={{ left: `${xHoje}%` }} />
            </div>
          )}

          {setas.length > 0 && (
            <div className="pointer-events-none absolute inset-y-0 left-[300px] right-0 z-[5]">
              <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 100 ${alturaTotal}`} preserveAspectRatio="none" aria-hidden>
                {setas.map((s) => {
                  const xm = Math.max(s.x1 + 0.6, Math.min(s.x2 - 0.6, s.x1 + 0.6));
                  return (
                    <polyline key={s.chave} points={`${s.x1},${s.y1} ${xm},${s.y1} ${xm},${s.y2} ${s.x2},${s.y2}`} fill="none"
                      stroke={s.viola ? "#dc2626" : "#64748b"} strokeWidth={1.4} strokeDasharray={s.viola ? "4 3" : undefined} vectorEffect="non-scaling-stroke"><title>{s.titulo}</title></polyline>
                  );
                })}
              </svg>
              {setas.map((s) => (
                <span key={`p${s.chave}`} className="absolute h-0 w-0 -translate-x-full -translate-y-1/2 border-y-[4px] border-l-[6px] border-y-transparent"
                  style={{ left: `${s.x2}%`, top: s.y2, borderLeftColor: s.viola ? "#dc2626" : "#64748b" }} />
              ))}
            </div>
          )}

          {/* Fases do ciclo de vida */}
          {fasesComDatas.length > 0 && (
            <div className="grid grid-cols-[300px_1fr] border-b border-slate-200 bg-slate-50/60">
              <div className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">Fases do ciclo de vida</div>
              <div className="relative h-8">
                {grelha}
                {fasesComDatas.map((f) => {
                  const p = posicao(e, f.inicio!, f.fim!);
                  return (
                    <div key={f.tipo} title={`${f.tipo}: ${dataPT(f.inicio)} a ${dataPT(f.fim)}${f.real ? "" : " (previsto)"}`}
                      className="absolute top-1.5 flex h-5 items-center justify-center overflow-hidden rounded text-[10px] font-semibold text-white"
                      style={{ left: `${p.esquerda}%`, width: `${p.largura}%`, background: COR_FASE[f.tipo], opacity: f.real ? 1 : 0.55 }}>
                      {f.tipo}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {ord.map((t) => {
            const nivel = t.codigoWbs.split(".").length - 1;
            const cor = corDe.get(raizDe(t).id) ?? "#64748b";
            const grupo = !t.paiId && temFilhos.has(t.id);
            const est = estadoTarefa(t, hoje);
            const b = baseline?.get(t.id);
            const pos = t.inicio && t.fim ? posicao(e, t.inicio, t.fim) : null;
            const posB = b?.inicio && b?.fim ? posicao(e, b.inicio, b.fim) : null;
            const titulo = `${t.codigoWbs} ${t.nome} · ${dataPT(t.inicio)} a ${dataPT(t.fim)} · ${t.progresso}% · ${NOME_ESTADO[est]}${t.responsavel ? " · " + t.responsavel : ""}`;
            if (grupo) {
              return (
                <div key={t.id} className="grid grid-cols-[300px_1fr] border-b border-slate-100" style={{ background: `${cor}14` }}>
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <span className="rounded px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-white" style={{ background: cor }}>{t.codigoWbs} {t.nome}</span>
                  </div>
                  <div className="relative h-8">
                    {grelha}
                    {pos && (
                      <div title={titulo} className="absolute top-3 h-2 rounded-sm" style={{ left: `${pos.esquerda}%`, width: `${pos.largura}%`, background: cor }}>
                        <span className="absolute -bottom-1 left-0 h-2 w-1" style={{ background: cor }} /><span className="absolute -bottom-1 right-0 h-2 w-1" style={{ background: cor }} />
                      </div>
                    )}
                  </div>
                </div>
              );
            }
            return (
              <div key={t.id} className="grid grid-cols-[300px_1fr] border-b border-slate-100 hover:bg-slate-50">
                <div className="flex min-w-0 items-center gap-2 py-1.5 pr-2 text-sm" style={{ paddingLeft: `${0.5 + nivel * 0.9}rem` }}>
                  <span className="truncate" title={t.nome}>{t.marco && <span style={{ color: cor }}>◆ </span>}{t.nome}</span>
                  {!t.marco && <span className={`ml-auto shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${ESTILO_ESTADO[est]}`}>{NOME_ESTADO[est]}</span>}
                </div>
                <div className="relative h-8">
                  {grelha}
                  {posB && <div title="Baseline" className="absolute top-[26px] h-1 rounded-sm bg-slate-300" style={{ left: `${posB.esquerda}%`, width: `${posB.largura}%` }} />}
                  {pos && t.marco && (
                    <div title={titulo} className="absolute top-2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-2 border-white shadow" style={{ left: `${pos.esquerda + pos.largura}%`, background: est === "concluida" ? cor : est === "atrasada" ? "#dc2626" : cor }} />
                  )}
                  {pos && t.marco && (
                    <span className="absolute top-1.5 whitespace-nowrap pl-3 text-xs text-slate-700" style={{ left: `${pos.esquerda + pos.largura}%` }}>{t.nome}</span>
                  )}
                  {pos && !t.marco && (
                    <div title={titulo}
                      className={`absolute top-1.5 h-5 overflow-hidden rounded ${est === "atrasada" ? "ring-2 ring-red-500" : ""}`}
                      style={{ left: `${pos.esquerda}%`, width: `${pos.largura}%`, background: est === "por_iniciar" ? `${cor}40` : `${cor}66`, border: `1px solid ${cor}` }}>
                      <div className="h-full" style={{ width: `${t.progresso}%`, background: cor }} />
                    </div>
                  )}
                  {pos && !t.marco && (
                    <span className="pointer-events-none absolute top-1.5 whitespace-nowrap pl-1.5 text-xs leading-5 text-slate-600" style={{ left: `${pos.esquerda + pos.largura}%` }}>
                      {t.progresso}%{t.responsavel ? ` · ${t.responsavel}` : ""}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-6 rounded-sm bg-slate-500" />Progresso</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-6 rounded-sm bg-slate-500/30" />Por fazer</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-1 w-6 rounded-sm bg-slate-300" />Baseline</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rotate-45 bg-slate-500" />Marco</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-6 rounded-sm ring-2 ring-red-500" />Atrasada</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-px bg-red-500" />Hoje</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-px w-6 bg-slate-500" />Dependência</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-6 border-t border-dashed border-red-600" />Dependência violada</span>
        </div>
      </div>
    </div>
  );
}
