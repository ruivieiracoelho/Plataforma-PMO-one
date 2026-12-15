import Link from "next/link";
import { asc, desc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { Botao, Campo, Cartao, Entrada, Etiqueta, Selecao, Tabela, Titulo, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarAusencia, criarRecurso, eliminarAusencia, guardarEquipa } from "@/app/acoes/capacidade";
import { euros } from "@/lib/dominio";

export default async function Recursos({ searchParams }: PageProps<"/capacidade/recursos">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal !== "admin" && u.papelGlobal !== "pmo") notFound();
  const [recursos, equipas, utilizadores, feriados] = await Promise.all([
    db.select().from(schema.recursos).orderBy(desc(schema.recursos.ativo), asc(schema.recursos.nome)),
    db.select().from(schema.equipas).orderBy(asc(schema.equipas.nome)),
    db.select({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.utilizadores).where(eq(schema.utilizadores.ativo, true)).orderBy(asc(schema.utilizadores.nome)),
    db.select().from(schema.ausencias).where(isNull(schema.ausencias.recursoId)).orderBy(asc(schema.ausencias.inicio)),
  ]);
  const eq_ = (id: string | null) => equipas.find((e) => e.id === id)?.nome ?? "—";
  const nomeU = (id: string | null) => utilizadores.find((x) => x.id === id)?.nome ?? "—";
  return (
    <div className="space-y-4">
      <Titulo sub={<Link href="/capacidade" className="hover:underline">← Capacidade</Link>}>Recursos e equipas</Titulo>
      <Mensagens searchParams={searchParams} />
      <Cartao titulo={`Recursos (${recursos.length})`}>
        <Tabela cabecalho={["Nome", "Perfil", "Equipa", "Competências", "h/semana", "% projetos", "Rate", ""]} vazio={recursos.length === 0}>
          {recursos.map((r) => (
            <tr key={r.id} className={r.ativo ? "" : "opacity-50"}>
              <td className="px-2 py-1.5"><Link className="font-medium hover:underline" href={`/capacidade/recursos/${r.id}`}>{r.nome}</Link> {r.externo && <Etiqueta cor="azul">externo</Etiqueta>}</td>
              <td className="px-2 py-1.5">{r.perfil}</td><td className="px-2 py-1.5">{eq_(r.equipaId)}</td>
              <td className="px-2 py-1.5 text-xs">{r.competencias ?? "—"}</td><td className="px-2 py-1.5">{Number(r.horasSemana)}</td>
              <td className="px-2 py-1.5">{r.percentProjetos}%</td><td className="px-2 py-1.5">{r.rate ? `${euros(r.rate)}/h` : "—"}</td>
              <td className="px-2 py-1.5 text-xs">{r.ativo ? "" : "inativo"}</td>
            </tr>
          ))}
        </Tabela>
        <form action={criarRecurso} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4 sm:items-end">
          <Campo rotulo="Nome"><Entrada name="nome" required /></Campo>
          <Campo rotulo="Perfil genérico"><Entrada name="perfil" required placeholder="ex.: Analista SAP" /></Campo>
          <Campo rotulo="Equipa"><Selecao name="equipaId"><option value="">—</option>{equipas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</Selecao></Campo>
          <Campo rotulo="Utilizador da plataforma"><Selecao name="utilizadorId"><option value="">—</option>{utilizadores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecao></Campo>
          <Campo rotulo="Competências" ajuda="Separadas por vírgula"><Entrada name="competencias" /></Campo>
          <Campo rotulo="Horas por semana"><Entrada name="horasSemana" type="number" step="0.5" defaultValue={40} /></Campo>
          <Campo rotulo="% para projetos" ajuda="O resto é BAU"><Entrada name="percentProjetos" type="number" min={0} max={100} defaultValue={100} /></Campo>
          <Campo rotulo="Rate (EUR/h)"><Entrada name="rate" type="number" step="0.01" /></Campo>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="externo" value="1" /> Externo</label>
          <div><Botao>Adicionar recurso</Botao></div>
        </form>
      </Cartao>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Equipas">
          <Tabela cabecalho={["Equipa", "Responsável", "Pessoas"]} vazio={equipas.length === 0}>
            {equipas.map((e) => (
              <tr key={e.id}>
                <td className="px-2 py-1.5"><Link className="hover:underline" href={`/capacidade?vista=pessoa&equipa=${e.id}`}>{e.nome}</Link></td>
                <td className="px-2 py-1.5">{nomeU(e.responsavelId)}</td>
                <td className="px-2 py-1.5">{recursos.filter((r) => r.equipaId === e.id && r.ativo).length}</td>
              </tr>
            ))}
          </Tabela>
          <form action={guardarEquipa} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3 sm:items-end">
            <Campo rotulo="Nova equipa"><Entrada name="nome" required /></Campo>
            <Campo rotulo="Responsável"><Selecao name="responsavelId"><option value="">—</option>{utilizadores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Selecao></Campo>
            <div><Botao>Criar equipa</Botao></div>
          </form>
        </Cartao>
        <Cartao titulo="Feriados e fechos (todos)">
          <Tabela cabecalho={["Data", "Descrição", ""]} vazio={feriados.length === 0}>
            {feriados.map((a) => (
              <tr key={a.id}>
                <td className="px-2 py-1.5">{dataPT(a.inicio)}{a.fim !== a.inicio && ` a ${dataPT(a.fim)}`}</td>
                <td className="px-2 py-1.5">{a.descricao ?? "—"}</td>
                <td className="px-2 py-1.5"><form action={eliminarAusencia}><input type="hidden" name="id" value={a.id} /><Botao variante="fantasma">Eliminar</Botao></form></td>
              </tr>
            ))}
          </Tabela>
          <form action={adicionarAusencia} className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4 sm:items-end">
            <input type="hidden" name="tipo" value="feriado" />
            <Campo rotulo="De"><Entrada type="date" name="inicio" required /></Campo>
            <Campo rotulo="Até"><Entrada type="date" name="fim" required /></Campo>
            <Campo rotulo="Descrição"><Entrada name="descricao" placeholder="ex.: Natal" /></Campo>
            <div><Botao>Adicionar</Botao></div>
          </form>
        </Cartao>
      </div>
    </div>
  );
}
