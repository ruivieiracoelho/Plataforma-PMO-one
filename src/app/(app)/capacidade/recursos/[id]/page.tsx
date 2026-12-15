import Link from "next/link";
import { and, asc, eq, gte } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { Botao, Campo, Cartao, Entrada, Selecao, Tabela, Titulo, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarAusencia, atualizarRecurso, eliminarAusencia } from "@/app/acoes/capacidade";
import { dataISO } from "@/lib/dominio";

const TIPOS = { ferias: "Férias", ausencia: "Ausência", bau: "BAU / operação", formacao: "Formação", feriado: "Feriado" } as const;

export default async function Recurso({ params, searchParams }: PageProps<"/capacidade/recursos/[id]">) {
  const u = await exigirUtilizador();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || u.papelGlobal === "leitor") notFound();
  const [r] = await db.select().from(schema.recursos).where(eq(schema.recursos.id, id)).limit(1);
  if (!r) notFound();
  const [equipa] = r.equipaId ? await db.select().from(schema.equipas).where(eq(schema.equipas.id, r.equipaId)) : [];
  const gestao = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  const geriAusencias = gestao || r.utilizadorId === u.id || equipa?.responsavelId === u.id;
  const hoje = dataISO(new Date());
  const [aus, alocs, equipas, utilizadores] = await Promise.all([
    db.select().from(schema.ausencias).where(eq(schema.ausencias.recursoId, id)).orderBy(asc(schema.ausencias.inicio)),
    db.select({ a: schema.alocacoes, codigo: schema.projetos.codigo, nome: schema.projetos.nome, confidencial: schema.projetos.confidencial })
      .from(schema.alocacoes).innerJoin(schema.projetos, eq(schema.alocacoes.projetoId, schema.projetos.id))
      .where(and(eq(schema.alocacoes.recursoId, id), gte(schema.alocacoes.fim, hoje))).orderBy(asc(schema.alocacoes.inicio)),
    gestao ? db.select().from(schema.equipas).orderBy(asc(schema.equipas.nome)) : Promise.resolve([]),
    gestao ? db.select({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.utilizadores).orderBy(asc(schema.utilizadores.nome)) : Promise.resolve([]),
  ]);
  return (
    <div className="space-y-4">
      <Titulo sub={<><Link href="/capacidade" className="hover:underline">← Capacidade</Link> · {r.perfil}{equipa && ` · ${equipa.nome}`}</>}>{r.nome}</Titulo>
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Alocações em curso e futuras">
          <Tabela cabecalho={["Projeto", "Fase", "Período", "%"]} vazio={alocs.length === 0}>
            {alocs.map(({ a, codigo, nome, confidencial }) => (
              <tr key={a.id}>
                <td className="px-2 py-1.5">{confidencial && !gestao ? "Projeto confidencial" : <Link className="hover:underline" href={`/projetos/${a.projetoId}/alocacoes`}>{codigo} · {nome}</Link>}</td>
                <td className="px-2 py-1.5">{a.fase ?? "—"}</td>
                <td className="px-2 py-1.5">{dataPT(a.inicio)} a {dataPT(a.fim)}</td>
                <td className="px-2 py-1.5">{a.percentagem}%</td>
              </tr>
            ))}
          </Tabela>
        </Cartao>
        <Cartao titulo="Indisponibilidade (férias, ausências, BAU, formação)">
          <Tabela cabecalho={["Tipo", "Período", "Horas/dia", ""]} vazio={aus.length === 0}>
            {aus.map((a) => (
              <tr key={a.id}>
                <td className="px-2 py-1.5">{TIPOS[a.tipo]}{a.descricao && <span className="text-xs text-slate-500"> · {a.descricao}</span>}</td>
                <td className="px-2 py-1.5">{dataPT(a.inicio)} a {dataPT(a.fim)}</td>
                <td className="px-2 py-1.5">{a.horasDia ? Number(a.horasDia) : "dia inteiro"}</td>
                <td className="px-2 py-1.5">{geriAusencias && <form action={eliminarAusencia}><input type="hidden" name="id" value={a.id} /><Botao variante="fantasma">Eliminar</Botao></form>}</td>
              </tr>
            ))}
          </Tabela>
          {geriAusencias && (
            <form action={adicionarAusencia} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3 sm:items-end">
              <input type="hidden" name="recursoId" value={id} />
              <Campo rotulo="Tipo"><Selecao name="tipo">{(["ferias", "ausencia", "bau", "formacao"] as const).map((t) => <option key={t} value={t}>{TIPOS[t]}</option>)}</Selecao></Campo>
              <Campo rotulo="De"><Entrada type="date" name="inicio" required /></Campo>
              <Campo rotulo="Até"><Entrada type="date" name="fim" required /></Campo>
              <Campo rotulo="Horas por dia" ajuda="Vazio = dia inteiro"><Entrada name="horasDia" type="number" step="0.5" /></Campo>
              <Campo rotulo="Nota"><Entrada name="descricao" /></Campo>
              <div><Botao>Registar</Botao></div>
            </form>
          )}
        </Cartao>
      </div>
      {gestao && (
        <Cartao titulo="Dados do recurso">
          <form action={atualizarRecurso} className="grid gap-2 sm:grid-cols-4 sm:items-end">
            <input type="hidden" name="id" value={id} />
            <Campo rotulo="Nome"><Entrada name="nome" defaultValue={r.nome} required /></Campo>
            <Campo rotulo="Perfil genérico"><Entrada name="perfil" defaultValue={r.perfil} required /></Campo>
            <Campo rotulo="Equipa"><Selecao name="equipaId" defaultValue={r.equipaId ?? ""}><option value="">—</option>{equipas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="Utilizador da plataforma"><Selecao name="utilizadorId" defaultValue={r.utilizadorId ?? ""}><option value="">—</option>{utilizadores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecao></Campo>
            <Campo rotulo="Competências"><Entrada name="competencias" defaultValue={r.competencias ?? ""} /></Campo>
            <Campo rotulo="Horas por semana"><Entrada name="horasSemana" type="number" step="0.5" defaultValue={Number(r.horasSemana)} /></Campo>
            <Campo rotulo="% para projetos"><Entrada name="percentProjetos" type="number" min={0} max={100} defaultValue={r.percentProjetos} /></Campo>
            <Campo rotulo="Rate (EUR/h)"><Entrada name="rate" type="number" step="0.01" defaultValue={r.rate ?? ""} /></Campo>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="externo" value="1" defaultChecked={r.externo} /> Externo</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="ativo" value="1" defaultChecked={r.ativo} /> Ativo</label>
            <div><Botao>Guardar</Botao></div>
          </form>
        </Cartao>
      )}
    </div>
  );
}
