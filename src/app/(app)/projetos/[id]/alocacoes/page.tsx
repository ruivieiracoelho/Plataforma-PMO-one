import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { FASES, HORAS_SEMANA_PADRAO, diasUteis } from "@/lib/dominio";
import { Botao, Campo, Cartao, Entrada, Selecao, Tabela, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarAlocacao, atualizarAlocacao } from "@/app/acoes/capacidade";
import { pedirReserva } from "@/app/acoes/avancado";
import { Etiqueta } from "@/components/ui";

export default async function Alocacoes({ params, searchParams }: PageProps<"/projetos/[id]/alocacoes">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const [alocs, recursos, equipas, reservas, reais] = await Promise.all([
    db.select().from(schema.alocacoes).where(eq(schema.alocacoes.projetoId, id)).orderBy(asc(schema.alocacoes.inicio)),
    db.select().from(schema.recursos).where(eq(schema.recursos.ativo, true)).orderBy(asc(schema.recursos.perfil), asc(schema.recursos.nome)),
    db.select().from(schema.equipas).orderBy(asc(schema.equipas.nome)),
    db.select().from(schema.reservas).where(eq(schema.reservas.projetoId, id)).orderBy(asc(schema.reservas.inicio)),
    db.select({ recursoId: schema.horas.recursoId, h: sql<string>`sum(${schema.horas.horas})` }).from(schema.horas).where(eq(schema.horas.projetoId, id)).groupBy(schema.horas.recursoId),
  ]);
  const totalReal = reais.reduce((t, x) => t + Number(x.h), 0);
  const todos = alocs.some((a) => a.recursoId && !recursos.some((r) => r.id === a.recursoId))
    ? await db.select().from(schema.recursos) : recursos;
  const rec = (rid: string | null) => todos.find((r) => r.id === rid);
  const edita = c.pode("editar_projeto");
  const horas = (a: (typeof alocs)[number]) => (diasUteis(a.inicio, a.fim).length * (Number(rec(a.recursoId)?.horasSemana ?? HORAS_SEMANA_PADRAO) / 5) * a.percentagem) / 100;
  const total = alocs.reduce((t, a) => t + horas(a), 0);
  const semPessoa = alocs.filter((a) => !a.recursoId).length;
  const perfis = [...new Set(recursos.map((r) => r.perfil))];
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <Cartao titulo="Alocação de recursos" acoes={<Link href="/capacidade" className="text-sm underline">Ver heatmap de capacidade</Link>}>
        <p className="mb-2 text-sm text-slate-600">
          Comece por perfil genérico (ex.: 50% de um Analista SAP em PLAN) e atribua a pessoa quando estiver confirmada.
          Esforço total estimado: <b>{Math.round(total).toLocaleString("pt-PT")} h</b>{totalReal > 0 && <> · real registado em timesheet: <b>{Math.round(totalReal).toLocaleString("pt-PT")} h</b> ({reais.map((x) => `${rec(x.recursoId)?.nome ?? "?"} ${Number(x.h)} h`).join(", ")})</>}{semPessoa > 0 && <> · <span className="text-violet-700">{semPessoa} alocação(ões) sem pessoa</span></>}.
        </p>
        <Tabela cabecalho={["Perfil", "Pessoa", "Fase", "Período", "%", "Horas", ""]} vazio={alocs.length === 0}>
          {alocs.map((a) => (
            <tr key={a.id}>
              <td className="px-2 py-1.5">{a.perfil}{a.nota && <div className="text-xs text-slate-500">{a.nota}</div>}</td>
              {edita ? (
                <td className="px-2 py-1.5" colSpan={1}>
                  <form action={atualizarAlocacao} id={`f-${a.id}`} className="flex gap-1">
                    <input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={a.id} />
                    <Selecao name="recursoId" defaultValue={a.recursoId ?? ""} className="w-48">
                      <option value="">— por atribuir —</option>
                      {recursos.filter((r) => r.perfil === a.perfil || r.id === a.recursoId).map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
                      <optgroup label="Outros perfis">{recursos.filter((r) => r.perfil !== a.perfil && r.id !== a.recursoId).map((r) => <option key={r.id} value={r.id}>{r.nome} ({r.perfil})</option>)}</optgroup>
                    </Selecao>
                  </form>
                </td>
              ) : <td className="px-2 py-1.5">{rec(a.recursoId)?.nome ?? <span className="text-violet-700">por atribuir</span>}</td>}
              <td className="px-2 py-1.5">{a.fase ?? "—"}</td>
              <td className="px-2 py-1.5">{dataPT(a.inicio)} a {dataPT(a.fim)}</td>
              <td className="px-2 py-1.5">{edita ? <Entrada form={`f-${a.id}`} name="percentagem" type="number" min={1} max={100} defaultValue={a.percentagem} className="w-20" /> : `${a.percentagem}%`}</td>
              <td className="px-2 py-1.5 tabular-nums">{Math.round(horas(a))}</td>
              <td className="px-2 py-1.5">
                {edita && <div className="flex gap-1">
                  <Botao form={`f-${a.id}`} variante="secundario">Guardar</Botao>
                  <Botao form={`f-${a.id}`} name="eliminar" value="1" variante="fantasma">Eliminar</Botao>
                </div>}
              </td>
            </tr>
          ))}
        </Tabela>
        {edita && (
          <form action={adicionarAlocacao} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Perfil genérico" ajuda="Ou escolha a pessoa"><Entrada name="perfil" list="perfis" placeholder="ex.: Analista SAP" /></Campo>
            <datalist id="perfis">{perfis.map((p) => <option key={p} value={p} />)}</datalist>
            <Campo rotulo="Pessoa"><Selecao name="recursoId"><option value="">— por atribuir —</option>{recursos.map((r) => <option key={r.id} value={r.id}>{r.nome} ({r.perfil})</option>)}</Selecao></Campo>
            <Campo rotulo="Fase"><Selecao name="fase"><option value="">—</option>{FASES.map((f) => <option key={f}>{f}</option>)}</Selecao></Campo>
            <Campo rotulo="% de dedicação"><Entrada name="percentagem" type="number" min={1} max={100} defaultValue={50} required /></Campo>
            <Campo rotulo="De" ajuda="Vazio = datas da fase"><Entrada type="date" name="inicio" /></Campo>
            <Campo rotulo="Até"><Entrada type="date" name="fim" /></Campo>
            <Campo rotulo="Nota"><Entrada name="nota" placeholder="ex.: testes de aceitação" /></Campo>
            <div><Botao>Adicionar alocação</Botao></div>
          </form>
        )}
      </Cartao>
      <Cartao titulo="Janelas críticas" acoes={<Link href="/capacidade/janelas" className="text-sm underline">Todos os pedidos</Link>}>
        <p className="mb-2 text-sm text-slate-600">Reserve uma equipa para um período crítico (ex.: testes de aceitação). O Responsável da equipa confirma ou recusa.</p>
        <Tabela cabecalho={["Equipa / pessoa", "Período", "Motivo", "Estado"]} vazio={reservas.length === 0}>
          {reservas.map((r) => (
            <tr key={r.id}>
              <td className="px-2 py-1.5">{equipas.find((e) => e.id === r.equipaId)?.nome}{r.recursoId && ` · ${rec(r.recursoId)?.nome ?? ""}`}</td>
              <td className="px-2 py-1.5">{dataPT(r.inicio)} a {dataPT(r.fim)}</td>
              <td className="px-2 py-1.5">{r.motivo}</td>
              <td className="px-2 py-1.5"><Etiqueta cor={r.estado === "confirmada" ? "verde" : r.estado === "recusada" ? "vermelho" : "ambar"}>{r.estado}</Etiqueta>{r.comentario && <span className="text-xs text-slate-500"> {r.comentario}</span>}</td>
            </tr>
          ))}
        </Tabela>
        {edita && equipas.length > 0 && (
          <form action={pedirReserva} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-6 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <Campo rotulo="Equipa"><Selecao name="equipaId" required>{equipas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="Pessoa (opcional)"><Selecao name="recursoId"><option value="">— equipa —</option>{recursos.filter((r) => r.equipaId).map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="De"><Entrada type="date" name="inicio" required /></Campo>
            <Campo rotulo="Até"><Entrada type="date" name="fim" required /></Campo>
            <Campo rotulo="Motivo"><Entrada name="motivo" required placeholder="ex.: testes de aceitação" /></Campo>
            <div><Botao>Pedir reserva</Botao></div>
          </form>
        )}
      </Cartao>
    </div>
  );
}
