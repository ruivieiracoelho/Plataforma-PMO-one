import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { compararWbs, desvioDias, dataISO } from "@/lib/dominio";
import { Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Tabela, dataHoraPT, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import Gantt from "@/components/gantt";
import { adicionarComunicacao, adicionarDependenciaTarefa, adicionarTarefa, atualizarTarefa, guardarBaseline, removerDependenciaTarefa } from "@/app/acoes/planeamento";
import { violaDependencia } from "@/lib/gantt";

type Snap = { fimPrevisto: string | null; tarefas: { id: string; inicio?: string | null; fim: string | null }[]; custoOrcado: number };

export default async function Plano({ params, searchParams }: PageProps<"/projetos/[id]/plano">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const [tarefas, baselines, comunicacao, fases, deps] = await Promise.all([
    db.select().from(schema.tarefas).where(eq(schema.tarefas.projetoId, id)),
    db.select({ b: schema.baselines, autor: schema.utilizadores.nome }).from(schema.baselines).leftJoin(schema.utilizadores, eq(schema.baselines.autorId, schema.utilizadores.id)).where(eq(schema.baselines.projetoId, id)).orderBy(desc(schema.baselines.criadoEm)),
    db.select().from(schema.planoComunicacao).where(eq(schema.planoComunicacao.projetoId, id)),
    db.select().from(schema.fases).where(eq(schema.fases.projetoId, id)),
    db.select().from(schema.dependenciasTarefa).where(eq(schema.dependenciasTarefa.projetoId, id)),
  ]);
  const nomeT = (tid: string) => { const t = tarefas.find((x) => x.id === tid); return t ? `${t.codigoWbs} ${t.nome}` : "?"; };
  tarefas.sort((a, b) => compararWbs(a.codigoWbs, b.codigoWbs));
  const ativa = baselines.find((x) => x.b.ativa)?.b;
  const snap = ativa?.snapshot as Snap | undefined;
  const fimAtual = tarefas.reduce<string | null>((m, t) => (t.fim && (!m || t.fim > m) ? t.fim : m), null);
  const fimBase = snap ? snap.tarefas.reduce<string | null>((m, t) => (t.fim && (!m || t.fim > m) ? t.fim : m), null) : null;
  const dProj = desvioDias(fimAtual, fimBase);
  const esforco = tarefas.filter((t) => !tarefas.some((f) => f.paiId === t.id));
  const totalH = esforco.reduce((a, t) => a + Number(t.esforcoHoras ?? 0), 0);
  const progresso = totalH ? Math.round(esforco.reduce((a, t) => a + Number(t.esforcoHoras ?? 0) * t.progresso, 0) / totalH) : null;
  const hoje = dataISO(new Date());
  const edita = c.pode("editar_projeto");
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 md:grid-cols-4">
        <Cartao><p className="text-xs uppercase text-slate-500">Tarefas</p><p className="text-2xl font-semibold">{tarefas.length}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Progresso (ponderado por esforço)</p><p className="text-2xl font-semibold">{progresso == null ? "—" : `${progresso}%`}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Baseline ativa</p><p className="text-lg font-semibold">{ativa ? ativa.nome : "Nenhuma"}</p>{ativa && <p className="text-xs text-slate-500">{dataHoraPT(ativa.criadoEm)}</p>}</Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Desvio de prazo vs baseline</p><p className={`text-2xl font-semibold ${dProj && dProj > 0 ? "text-red-700" : ""}`}>{dProj == null ? "—" : `${dProj > 0 ? "+" : ""}${dProj} dias`}</p></Cartao>
      </div>
      <Cartao titulo="Gantt do projeto" acoes={<span className="text-xs text-slate-500">Cores por pacote de trabalho · linha vermelha = hoje</span>}>
        <Gantt hoje={hoje} dependencias={deps}
          tarefas={tarefas}
          fases={fases.sort((a, b) => a.ordem - b.ordem).map((f) => ({ tipo: f.tipo, inicio: f.inicioReal ?? f.inicioPrevisto, fim: f.fimReal ?? f.fimPrevisto, real: !!f.inicioReal }))}
          baseline={snap ? new Map(snap.tarefas.map((x) => [x.id, { inicio: x.inicio ?? null, fim: x.fim }])) : undefined} />
      </Cartao>
      <Cartao titulo={`Dependências entre tarefas (${deps.length})`}>
        <p className="mb-2 text-xs text-slate-500">Fim-início: a sucessora só deve começar depois de a predecessora acabar. As violações aparecem a vermelho no Gantt.</p>
        <ul className="mb-3 space-y-1 text-sm">
          {deps.map((d) => {
            const a = tarefas.find((t) => t.id === d.predecessoraId), b = tarefas.find((t) => t.id === d.sucessoraId);
            const viola = violaDependencia(a?.fim ?? null, b?.inicio ?? null);
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-2">
                <span>{nomeT(d.predecessoraId)} <span className="text-slate-400">→</span> {nomeT(d.sucessoraId)}</span>
                {viola && <Etiqueta cor="vermelho">Começa antes do fim da predecessora</Etiqueta>}
                {edita && <form action={removerDependenciaTarefa}><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={d.id} /><Botao variante="fantasma" className="text-xs">Remover</Botao></form>}
              </li>
            );
          })}
          {deps.length === 0 && <li className="text-slate-500">Sem dependências.</li>}
        </ul>
        {edita && tarefas.length > 1 && (
          <form action={adicionarDependenciaTarefa} className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Predecessora"><Selecao name="predecessoraId" required>{tarefas.map((t) => <option key={t.id} value={t.id}>{t.codigoWbs} {t.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="Sucessora"><Selecao name="sucessoraId" required>{tarefas.map((t) => <option key={t.id} value={t.id}>{t.codigoWbs} {t.nome}</option>)}</Selecao></Campo>
            <Botao>Adicionar dependência</Botao>
          </form>
        )}
      </Cartao>
      <Cartao titulo="WBS e calendário (edição)">
        <Tabela cabecalho={["WBS", "Tarefa / pacote", "Responsável", "Início", "Fim", "Esforço (h)", "Progresso", "Desvio", ""]} vazio={tarefas.length === 0}>
          {tarefas.map((t) => {
            const nivel = t.codigoWbs.split(".").length - 1;
            const bt = snap?.tarefas.find((x) => x.id === t.id);
            const d = desvioDias(t.fim, bt?.fim ?? null);
            const atrasada = t.fim && t.fim < hoje && t.progresso < 100;
            return (
              <tr key={t.id}>
                <td className="px-2 py-1.5 font-mono text-xs">{t.codigoWbs}</td>
                <td className="px-2 py-1.5" style={{ paddingLeft: `${0.5 + nivel * 1.25}rem` }}>{t.marco ? "◆ " : ""}{tarefas.some((f) => f.paiId === t.id) ? <strong>{t.nome}</strong> : t.nome} {atrasada && <Etiqueta cor="vermelho">Atrasada</Etiqueta>}</td>
                <td colSpan={6} className="px-2 py-1.5">
                  <form action={atualizarTarefa} className="flex flex-wrap items-center gap-1 text-xs">
                    <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={t.id} />
                    <input name="responsavel" defaultValue={t.responsavel ?? ""} disabled={!edita} className="w-28 rounded border border-slate-300 px-1 py-0.5" aria-label="Responsável" />
                    <input type="date" name="inicio" defaultValue={t.inicio ?? ""} disabled={!edita} className="rounded border border-slate-300 px-1 py-0.5" aria-label="Início" />
                    <input type="date" name="fim" defaultValue={t.fim ?? ""} disabled={!edita} className="rounded border border-slate-300 px-1 py-0.5" aria-label="Fim" />
                    <span className="w-14 text-right">{t.esforcoHoras ?? "—"}</span>
                    <input type="number" name="progresso" min={0} max={100} defaultValue={t.progresso} disabled={!edita} className="w-14 rounded border border-slate-300 px-1 py-0.5" aria-label="Progresso %" />%
                    <span className={`w-14 ${d && d > 0 ? "text-red-700" : ""}`}>{d == null ? "" : `${d > 0 ? "+" : ""}${d}d`}</span>
                    {edita && <Botao variante="fantasma" className="text-xs">OK</Botao>}
                    {edita && <Botao variante="fantasma" className="text-xs text-red-700" name="eliminar" value="1">Eliminar</Botao>}
                  </form>
                </td>
              </tr>
            );
          })}
        </Tabela>
        {edita && (
          <form action={adicionarTarefa} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-8 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <div className="sm:col-span-2"><Campo rotulo="Nome"><Entrada name="nome" required /></Campo></div>
            <Campo rotulo="Dentro de"><Selecao name="paiId" defaultValue=""><option value="">(raiz)</option>{tarefas.map((t) => <option key={t.id} value={t.id}>{t.codigoWbs} {t.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="Responsável"><Entrada name="responsavel" /></Campo>
            <Campo rotulo="Início"><Entrada type="date" name="inicio" /></Campo>
            <Campo rotulo="Fim"><Entrada type="date" name="fim" /></Campo>
            <Campo rotulo="Esforço (h)"><Entrada name="esforcoHoras" inputMode="decimal" /></Campo>
            <div className="flex items-center gap-2"><label className="flex items-center gap-1 text-xs"><input type="checkbox" name="marco" /> Marco</label><Botao>Adicionar</Botao></div>
          </form>
        )}
      </Cartao>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Baselines">
          <ul className="mb-3 space-y-1 text-sm">
            {baselines.map(({ b, autor }) => <li key={b.id}>{b.ativa && <Etiqueta cor="verde">Ativa</Etiqueta>} {b.nome} <span className="text-xs text-slate-500">· {dataHoraPT(b.criadoEm)} · {autor}</span></li>)}
            {baselines.length === 0 && <li className="text-slate-500">Sem baselines.</li>}
          </ul>
          {edita && (
            <form action={guardarBaseline} className="flex gap-2">
              <input type="hidden" name="projetoId" value={id} />
              <Entrada name="nome" required placeholder={`ex.: Baseline ${baselines.length + 1} · aprovação do plano`} />
              <Botao>Guardar baseline</Botao>
            </form>
          )}
          <p className="mt-2 text-xs text-slate-500">A baseline guarda datas das tarefas, das fases e o custo orçado. A nova baseline passa a ser a referência dos desvios.</p>
        </Cartao>
        <Cartao titulo="Plano de comunicação">
          <Tabela cabecalho={["Destinatário", "Conteúdo", "Frequência", "Canal", "Responsável", ""]} vazio={comunicacao.length === 0}>
            {comunicacao.map((l) => (
              <tr key={l.id}>
                <td className="px-2 py-1.5">{l.destinatario}{l.nivelDetalhe && <span className="block text-xs text-slate-500">{l.nivelDetalhe}</span>}</td>
                <td className="px-2 py-1.5">{l.conteudo}</td><td className="px-2 py-1.5">{l.frequencia}</td><td className="px-2 py-1.5">{l.canal}</td><td className="px-2 py-1.5">{l.responsavel ?? "—"}</td>
                <td className="px-2 py-1.5">{edita && <form action={adicionarComunicacao}><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="eliminar" value={l.id} /><Botao variante="fantasma" className="text-xs">Remover</Botao></form>}</td>
              </tr>
            ))}
          </Tabela>
          {edita && (
            <form action={adicionarComunicacao} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3">
              <input type="hidden" name="projetoId" value={id} />
              <Entrada name="destinatario" required placeholder="Destinatário (ex.: Steering)" aria-label="Destinatário" />
              <Entrada name="conteudo" required placeholder="Conteúdo (ex.: PDS executivo)" aria-label="Conteúdo" />
              <Entrada name="frequencia" required placeholder="Frequência (ex.: mensal)" aria-label="Frequência" />
              <Entrada name="canal" required placeholder="Canal (ex.: reunião)" aria-label="Canal" />
              <Entrada name="responsavel" placeholder="Responsável" aria-label="Responsável" />
              <Selecao name="nivelDetalhe" aria-label="Nível de detalhe"><option value="Detalhado (equipa)">Detalhado (equipa)</option><option value="Executivo (Steering)">Executivo (Steering)</option><option value="Informativo">Informativo</option></Selecao>
              <Botao>Adicionar</Botao>
            </form>
          )}
        </Cartao>
      </div>
    </div>
  );
}
