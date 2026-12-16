import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirUtilizador } from "@/lib/auth";
import { calcularHeatmap, lerFiltros, type Celula, type Linha } from "@/lib/capacidade";
import { Botao, Cartao, Entrada, LinkBotao, Selecao, Tabela, Titulo, dataPT, cx } from "@/components/ui";

const COR = { vazio: "bg-slate-50 text-slate-300", sub: "bg-sky-100 text-sky-900", ok: "bg-emerald-100 text-emerald-900", alerta: "bg-amber-200 text-amber-900", sobre: "bg-red-500 text-white" } as const;
const LEGENDA = [["sub", "Subalocado (<50%)"], ["ok", "Equilibrado (50–100%)"], ["alerta", "No limite (100–110%)"], ["sobre", "Sobrealocado (>110%)"]] as const;
const h = (n: number) => Math.round(n).toLocaleString("pt-PT");

function CelulaHeat({ c, soProcura }: { c: Celula; soProcura?: boolean }) {
  if (soProcura) return <td className="border border-white px-1 py-1.5 text-center text-xs tabular-nums bg-violet-100 text-violet-900" title={`${h(c.procura)} h pedidas sem pessoa`}>{c.procura ? h(c.procura) + "h" : ""}</td>;
  const pct = c.capacidade ? Math.round((c.procura / c.capacidade) * 100) : null;
  return (
    <td className={cx("border border-white px-1 py-1.5 text-center text-xs tabular-nums", COR[c.nivel])}
      title={`Procura ${h(c.procura)} h · Capacidade ${h(c.capacidade)} h`}>
      {c.nivel === "vazio" ? "·" : pct === null ? `${h(c.procura)}h` : `${pct}%`}
    </td>
  );
}

export default async function Capacidade({ searchParams }: PageProps<"/capacidade">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal === "leitor") notFound();
  const sp = await searchParams;
  const f = lerFiltros(sp);
  const r = await calcularHeatmap(f, u);
  const qs = new URLSearchParams({ vista: f.vista, gran: f.gran, de: f.de, n: String(f.n), equipa: f.equipa, competencia: f.competencia });
  const gestao = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  const linha = (l: Linha, soProcura = false) => (
    <tr key={l.chave}>
      <td className="sticky left-0 z-10 bg-white px-2 py-1.5 pr-4">
        {l.href ? <Link href={l.href} className="font-medium hover:underline">{l.nome}</Link> : <span className="font-medium">{l.nome}</span>}
        <div className="text-xs text-slate-500">{l.detalhe}</div>
      </td>
      {l.celulas.map((c, i) => <CelulaHeat key={i} c={c} soProcura={soProcura} />)}
    </tr>
  );
  return (
    <div>
      <Titulo sub="Procura (alocações dos projetos ativos) face à capacidade disponível para projetos, descontando férias, feriados, BAU e formação."
        acoes={<>
          <LinkBotao href="/capacidade/planeador">Planeador diário</LinkBotao>
          <LinkBotao variante="secundario" href={`/capacidade/exportar?${qs}`} prefetch={false}>Exportar CSV</LinkBotao>
          <LinkBotao variante="secundario" href="/capacidade/janelas">Janelas críticas</LinkBotao>
          {gestao && <LinkBotao variante="secundario" href="/capacidade/recursos">Recursos e equipas</LinkBotao>}
        </>}>
        Capacidade
      </Titulo>
      <form className="mb-4 flex flex-wrap items-end gap-2 text-sm">
        <label>Vista<Selecao name="vista" defaultValue={f.vista} className="w-36"><option value="pessoa">Por pessoa</option><option value="perfil">Por perfil</option><option value="equipa">Por equipa</option></Selecao></label>
        <label>Granularidade<Selecao name="gran" defaultValue={f.gran} className="w-32"><option value="semana">Semana</option><option value="mes">Mês</option></Selecao></label>
        <label>A partir de<Entrada type="date" name="de" defaultValue={f.de} className="w-40" /></label>
        <label>Períodos<Entrada type="number" name="n" min={1} max={26} defaultValue={f.n} className="w-20" /></label>
        <label>Equipa<Selecao name="equipa" defaultValue={f.equipa} className="w-44"><option value="">Todas</option>{r.equipas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Selecao></label>
        <label>Competência<Selecao name="competencia" defaultValue={f.competencia} className="w-44"><option value="">Todas</option>{r.competencias.map((c) => <option key={c}>{c}</option>)}</Selecao></label>
        <Botao>Aplicar</Botao>
      </form>
      <div className="mb-3 flex flex-wrap gap-3 text-xs text-slate-600">
        {LEGENDA.map(([k, t]) => <span key={k} className="flex items-center gap-1"><span className={cx("inline-block h-3 w-5 rounded-sm", COR[k])} />{t}</span>)}
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-5 rounded-sm bg-violet-100" />Procura sem pessoa (horas)</span>
      </div>
      <Cartao>
        {r.linhas.length === 0 && !r.semPessoa ? (
          <p className="text-sm text-slate-500">Sem recursos para estes filtros.{gestao && <> Comece por <Link className="underline" href="/capacidade/recursos">registar recursos</Link>.</>}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className="sticky left-0 z-10 bg-white px-2 py-1 text-left font-medium">{f.vista === "pessoa" ? "Pessoa" : f.vista === "perfil" ? "Perfil" : "Equipa"}</th>
                  {r.periodos.map((p) => <th key={p.inicio} className="min-w-12 px-1 py-1 text-center font-medium" title={`${dataPT(p.inicio)} a ${dataPT(p.fim)}`}>{p.rotulo}</th>)}
                </tr>
              </thead>
              <tbody>
                {r.linhas.map((l) => linha(l))}
                {r.semPessoa && linha(r.semPessoa, true)}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Cartao titulo={`Sobrealocações (${r.alertas.length})`}>
          {r.alertas.length === 0 ? <p className="text-sm text-slate-500">Nenhuma no período.</p> : (
            <ul className="space-y-1 text-sm">
              {r.alertas.slice(0, 30).map((a, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span>{a.href ? <Link href={a.href} className="hover:underline">{a.nome}</Link> : a.nome} · {a.periodo}</span>
                  <span className="font-medium text-red-700">{a.pct === null ? "sem capacidade" : `${a.pct}%`}</span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao titulo={`Alocações por perfil a atribuir nas próximas 4 ${f.gran === "mes" ? "meses" : "semanas"} (${r.porAtribuir.length})`}>
          <Tabela cabecalho={["Projeto", "Perfil", "Início", "%"]} vazio={r.porAtribuir.length === 0}>
            {r.porAtribuir.map((a, i) => (
              <tr key={i}>
                <td className="px-2 py-1.5">{a.projetoId ? <Link className="hover:underline" href={`/projetos/${a.projetoId}/alocacoes`}>{a.projeto}</Link> : a.projeto}</td>
                <td className="px-2 py-1.5">{a.perfil}</td><td className="px-2 py-1.5">{dataPT(a.inicio)}</td><td className="px-2 py-1.5">{a.pct}%</td>
              </tr>
            ))}
          </Tabela>
        </Cartao>
      </div>
    </div>
  );
}
