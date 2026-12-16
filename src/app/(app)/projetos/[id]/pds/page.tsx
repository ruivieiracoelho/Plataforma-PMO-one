import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina, sugestaoFeito, sugestaoProximos } from "@/lib/servico";
import { saudeDoProjeto } from "@/lib/saude-dados";
import { AreaTexto, Botao, Campo, Cartao, Entrada, Etiqueta, Rag, Selecao, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { criarPds, submeterPds } from "@/app/acoes/projeto";

const SECOES = [
  ["porque", "Porquê", "Contexto e objetivo do projeto"],
  ["quem", "Quem", "Equipa, stakeholders envolvidos"],
  ["como", "Como", "Abordagem e metodologia"],
  ["feito", "O que já fizemos", "Pré-preenchido com ações fechadas desde o último PDS"],
  ["proximosPassos", "Próximos passos", "Pré-preenchido com tarefas e ações dos próximos 14 dias"],
] as const;

function SelRag({ nome, rotulo, sugerido }: { nome: string; rotulo: string; sugerido?: string | null }) {
  return (
    <Campo rotulo={rotulo} ajuda={sugerido ? "Sugerido pelos dados" : undefined}>
      <Selecao name={nome} required defaultValue={sugerido ?? ""}><option value="" disabled>—</option><option value="verde">Verde</option><option value="ambar">Âmbar</option><option value="vermelho">Vermelho</option></Selecao>
    </Campo>
  );
}

export default async function Pds({ params, searchParams }: PageProps<"/projetos/[id]/pds">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const lista = await db.select({ p: schema.pds, autor: schema.utilizadores.nome }).from(schema.pds)
    .leftJoin(schema.utilizadores, eq(schema.pds.autorId, schema.utilizadores.id))
    .where(eq(schema.pds.projetoId, id)).orderBy(desc(schema.pds.data), desc(schema.pds.criadoEm));
  const edita = c.pode("editar_projeto");
  const anterior = lista.find((x) => x.p.submetido)?.p;
  const [feito, proximos, saudeP] = edita ? await Promise.all([sugestaoFeito(id), sugestaoProximos(id), saudeDoProjeto(c.projeto)]) : ["", "", null];
  const s = saudeP?.saude;
  return (
    <div className="space-y-4">
      <Mensagens searchParams={searchParams} />
      {edita && (
        <Cartao titulo="Novo ponto de situação (PDS)">
          <form action={criarPds} className="space-y-3">
            <input type="hidden" name="projetoId" value={id} />
            <div className="grid gap-3 sm:grid-cols-5">
              <Campo rotulo="Data"><Entrada type="date" name="data" required defaultValue={new Date().toISOString().slice(0, 10)} /></Campo>
              <SelRag nome="ragGlobal" rotulo="RAG global" sugerido={s?.global.cor} /><SelRag nome="ragAmbito" rotulo="Âmbito" sugerido={s?.ambito.cor} /><SelRag nome="ragPrazo" rotulo="Prazo" sugerido={s?.prazo.cor} /><SelRag nome="ragCusto" rotulo="Custo" sugerido={s?.custo.cor} />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {SECOES.map(([k, n, a]) => (
                <Campo key={k} rotulo={n} ajuda={a}>
                  <AreaTexto name={k} rows={4} defaultValue={k === "feito" ? feito : k === "proximosPassos" ? proximos : (anterior?.[k] ?? "")} />
                </Campo>
              ))}
            </div>
            <div className="flex gap-2">
              <Botao name="submeter" value="1">Submeter PDS</Botao>
              <Botao variante="secundario" name="submeter" value="0">Guardar rascunho</Botao>
            </div>
            {s && s.global.motivos.length > 0 && <p className="text-xs text-slate-600">Base da sugestão de RAG: {s.global.motivos.join("; ")}.</p>}
            <p className="text-xs text-slate-500">Porquê, Quem e Como vêm do PDS anterior. O RAG vem sugerido pelos dados do projeto; pode ajustá-lo. Ao submeter, o RAG global passa a ser o RAG do projeto no dashboard e no roadmap.</p>
          </form>
        </Cartao>
      )}
      <Cartao titulo={`Histórico (${lista.length})`}>
        <div className="space-y-3">
          {lista.map(({ p, autor }) => (
            <details key={p.id} className="rounded border border-slate-200 p-3">
              <summary className="flex cursor-pointer flex-wrap items-center gap-3 text-sm">
                <strong>{dataPT(p.data)}</strong>
                <Rag valor={p.ragGlobal} />
                <span className="text-xs text-slate-500">Âmbito {p.ragAmbito} · Prazo {p.ragPrazo} · Custo {p.ragCusto}</span>
                {!p.submetido && <Etiqueta cor="ambar">Rascunho</Etiqueta>}
                <span className="text-xs text-slate-500">por {autor ?? "—"}</span>
              </summary>
              <dl className="mt-3 grid gap-3 text-sm md:grid-cols-2">
                {SECOES.map(([k, n]) => (
                  <div key={k}><dt className="font-medium text-slate-700">{n}</dt><dd className="whitespace-pre-wrap text-slate-600">{p[k] || "—"}</dd></div>
                ))}
              </dl>
              {!p.submetido && edita && (
                <form action={submeterPds} className="mt-3"><input type="hidden" name="projetoId" value={id} /><input type="hidden" name="id" value={p.id} /><Botao variante="secundario">Submeter este rascunho</Botao></form>
              )}
            </details>
          ))}
          {lista.length === 0 && <p className="text-sm text-slate-500">Ainda não há PDS.</p>}
        </div>
      </Cartao>
    </div>
  );
}
