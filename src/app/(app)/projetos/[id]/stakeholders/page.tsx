import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { quadrantePoderInteresse } from "@/lib/dominio";
import { Botao, Campo, Cartao, Entrada, Selecao, Tabela } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarStakeholder, removerStakeholder } from "@/app/acoes/projeto";

const TIPOS = ["Sponsor", "Gestor de projeto", "Cliente", "Utilizador final", "Fornecedor", "Regulador", "Área interna", "Outro"];
const QUADRANTES = [
  { nome: "Manter satisfeito", p: true, i: false }, { nome: "Gerir de perto", p: true, i: true },
  { nome: "Monitorizar", p: false, i: false }, { nome: "Manter informado", p: false, i: true },
];

export default async function Stakeholders({ params, searchParams }: PageProps<"/projetos/[id]/stakeholders">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const lista = await db.select().from(schema.stakeholders).where(eq(schema.stakeholders.projetoId, id)).orderBy(asc(schema.stakeholders.nome));
  const utilizadores = await db.select({ id: schema.utilizadores.id, nome: schema.utilizadores.nome }).from(schema.utilizadores).where(eq(schema.utilizadores.ativo, true)).orderBy(asc(schema.utilizadores.nome));
  const edita = c.pode("editar_projeto");
  const escala = [1, 2, 3, 4, 5];
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 lg:grid-cols-5">
        <Cartao titulo="Registo de stakeholders" className="lg:col-span-3">
          <Tabela cabecalho={["Nome", "Organização", "Tipo", "Poder", "Interesse", "Estratégia", ""]} vazio={lista.length === 0}>
            {lista.map((s) => (
              <tr key={s.id}>
                <td className="px-2 py-1.5 font-medium">{s.nome}</td>
                <td className="px-2 py-1.5">{s.organizacao ?? "—"}</td>
                <td className="px-2 py-1.5">{s.tipo}</td>
                <td className="px-2 py-1.5">{s.poder}</td>
                <td className="px-2 py-1.5">{s.interesse}</td>
                <td className="px-2 py-1.5 text-xs">{quadrantePoderInteresse(s.poder, s.interesse)}</td>
                <td className="px-2 py-1.5">{edita && (
                  <form action={removerStakeholder}><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={s.id} /><Botao variante="fantasma" className="text-xs">Remover</Botao></form>
                )}</td>
              </tr>
            ))}
          </Tabela>
        </Cartao>
        <Cartao titulo="Matriz poder / interesse" className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-1 text-xs">
            {QUADRANTES.map((q) => (
              <div key={q.nome} className="min-h-24 rounded border border-slate-200 bg-slate-50 p-2">
                <p className="mb-1 font-semibold text-slate-600">{q.nome}</p>
                <ul>{lista.filter((s) => (s.poder >= 3) === q.p && (s.interesse >= 3) === q.i).map((s) => <li key={s.id}>{s.nome}</li>)}</ul>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">Vertical: poder (alto em cima). Horizontal: interesse (alto à direita). Alto = 3 ou mais.</p>
        </Cartao>
      </div>
      {edita && (
        <Cartao titulo="Adicionar stakeholder">
          <form action={adicionarStakeholder} className="grid gap-3 sm:grid-cols-6 sm:items-end">
            <input type="hidden" name="projetoId" value={id} />
            <div className="sm:col-span-2"><Campo rotulo="Nome"><Entrada name="nome" required /></Campo></div>
            <Campo rotulo="Organização"><Entrada name="organizacao" /></Campo>
            <Campo rotulo="Tipo"><Selecao name="tipo">{TIPOS.map((t) => <option key={t}>{t}</option>)}</Selecao></Campo>
            <Campo rotulo="Poder (1–5)"><Selecao name="poder" defaultValue="3">{escala.map((n) => <option key={n}>{n}</option>)}</Selecao></Campo>
            <Campo rotulo="Interesse (1–5)"><Selecao name="interesse" defaultValue="3">{escala.map((n) => <option key={n}>{n}</option>)}</Selecao></Campo>
            <div className="sm:col-span-2"><Campo rotulo="Ligado ao utilizador (opcional)">
              <Selecao name="utilizadorId" defaultValue=""><option value="">—</option>{utilizadores.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</Selecao>
            </Campo></div>
            <Botao>Adicionar</Botao>
          </form>
        </Cartao>
      )}
    </div>
  );
}
