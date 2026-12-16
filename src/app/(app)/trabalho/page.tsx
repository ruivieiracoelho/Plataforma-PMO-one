import Link from "next/link";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { carregarSaude } from "@/lib/saude-dados";
import { NOMES_GATE, dataISO, inicioSemana } from "@/lib/dominio";
import { Botao, Cartao, Etiqueta, FaseEtiqueta, LinkBotao, Rag, Tabela, Titulo, dataPT } from "@/components/ui";
import { RagCalculado } from "@/components/saude";
import Mensagens from "@/components/mensagens";
import { alterarEstadoRegisto } from "@/app/acoes/projeto";
import { divergeDoDeclarado } from "@/lib/saude";

/** V3 · Caixa única de trabalho: o que precisa de mim hoje, em todos os projetos. */
export default async function OMeuTrabalho({ searchParams }: PageProps<"/trabalho">) {
  const u = await exigirUtilizador();
  const hoje = dataISO(new Date());
  const pmo = u.papelGlobal === "pmo" || u.papelGlobal === "admin";

  const [meusPapeis, visiveis] = await Promise.all([
    db.select({ projetoId: schema.membrosProjeto.projetoId, papel: schema.membrosProjeto.papel }).from(schema.membrosProjeto)
      .where(eq(schema.membrosProjeto.utilizadorId, u.id)),
    db.select().from(schema.projetos).where(and(filtroVisibilidade(u), inArray(schema.projetos.estado, ["rascunho", "ativo", "suspenso"]))),
  ]);
  const papeis = (pid: string) => meusPapeis.filter((m) => m.projetoId === pid).map((m) => m.papel);
  const projeto = (pid: string) => visiveis.find((p) => p.id === pid);
  const ids = visiveis.map((p) => p.id);
  // Papéis de aprovação por projeto: PMO global aprova como "pmo"; sponsor do projeto aprova como "sponsor".
  const aprovoComo = (pid: string) => [...(u.papelGlobal === "pmo" ? ["pmo"] : []), ...(papeis(pid).includes("sponsor") ? ["sponsor"] : [])];

  const [gates, crs, acoes] = await Promise.all([
    ids.length ? db.select({ g: schema.gates, f: schema.fases }).from(schema.gates).innerJoin(schema.fases, eq(schema.gates.faseId, schema.fases.id))
      .where(and(inArray(schema.fases.projetoId, ids), eq(schema.gates.estado, "pendente"))) : [],
    ids.length ? db.select().from(schema.changeRequests)
      .where(and(inArray(schema.changeRequests.projetoId, ids), inArray(schema.changeRequests.estado, ["registado", "em_analise"]))) : [],
    db.select({ r: schema.registos, codigo: schema.projetos.codigo, nome: schema.projetos.nome }).from(schema.registos)
      .innerJoin(schema.projetos, eq(schema.registos.projetoId, schema.projetos.id))
      .where(and(eq(schema.registos.responsavelId, u.id), eq(schema.registos.tipo, "acao"), ne(schema.registos.estado, "fechado")))
      .orderBy(sql`${schema.registos.dataLimite} asc nulls last`),
  ]);
  const decisoes = gates.length ? await db.select().from(schema.decisoesGate).where(inArray(schema.decisoesGate.gateId, gates.map((x) => x.g.id))) : [];
  const gatesParaMim = gates.filter(({ g, f }) => {
    const ja = new Set(decisoes.filter((d) => d.gateId === g.id && d.ronda === g.ronda).map((d) => d.papel));
    return aprovoComo(f.projetoId).some((pp) => g.aprovadoresPapeis.includes(pp) && !ja.has(pp));
  });
  const crsParaMim = crs.filter((cr) => aprovoComo(cr.projetoId).length > 0);

  const geridos = visiveis.filter((p) => papeis(p.id).includes("gestor"));
  const saude = await carregarSaude(geridos);

  const [recurso] = await db.select().from(schema.recursos).where(and(eq(schema.recursos.utilizadorId, u.id), eq(schema.recursos.ativo, true))).limit(1);
  const semana = inicioSemana(hoje);
  const [horasSemana] = recurso ? await db.select({ h: sql<string>`coalesce(sum(${schema.horas.horas}), 0)` }).from(schema.horas)
    .where(and(eq(schema.horas.recursoId, recurso.id), eq(schema.horas.semana, semana))) : [];

  const vencidas = acoes.filter(({ r }) => r.dataLimite && r.dataLimite < hoje).length;
  const pdsPorFazer = geridos.filter((p) => saude.get(p.id)?.saude.global.motivos.includes("PDS em atraso"));
  const total = gatesParaMim.length + crsParaMim.length + vencidas + pdsPorFazer.length;

  return (
    <div className="space-y-4">
      <Titulo sub={total ? `${total} coisa(s) precisam de si. O resto está em dia.` : "Nada urgente à sua espera."}>O meu trabalho</Titulo>
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 md:grid-cols-4">
        <Cartao><p className="text-xs uppercase text-slate-500">Gates para decidir</p><p className="text-3xl font-semibold">{gatesParaMim.length}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Change requests para decidir</p><p className="text-3xl font-semibold">{crsParaMim.length}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">Ações vencidas</p><p className={`text-3xl font-semibold ${vencidas ? "text-red-700" : ""}`}>{vencidas}</p></Cartao>
        <Cartao><p className="text-xs uppercase text-slate-500">PDS a submeter</p><p className="text-3xl font-semibold">{pdsPorFazer.length}</p></Cartao>
      </div>

      {(gatesParaMim.length > 0 || crsParaMim.length > 0) && (
        <Cartao titulo="Decisões à sua espera">
          <ul className="space-y-1.5 text-sm">
            {gatesParaMim.map(({ g, f }) => {
              const p = projeto(f.projetoId)!;
              return (
                <li key={g.id} className="flex flex-wrap items-center gap-2">
                  <FaseEtiqueta fase={f.tipo} />
                  <Link href={`/projetos/${p.id}/ciclo`} className="font-medium hover:underline">{p.codigo} · {NOMES_GATE[f.tipo]}</Link>
                  <span className="text-slate-500">{p.nome}{g.pedidoEm && ` · pedido a ${dataPT(g.pedidoEm)}`}</span>
                </li>
              );
            })}
            {crsParaMim.map((cr) => {
              const p = projeto(cr.projetoId)!;
              return (
                <li key={cr.id} className="flex flex-wrap items-center gap-2">
                  <Etiqueta cor="azul">CR {cr.numero}</Etiqueta>
                  <Link href={`/projetos/${p.id}/alteracoes`} className="font-medium hover:underline">{p.codigo} · {cr.descricao}</Link>
                  <span className="text-slate-500">{cr.impactoDias ? `+${cr.impactoDias} dias` : ""}</span>
                </li>
              );
            })}
          </ul>
        </Cartao>
      )}

      {geridos.length > 0 && (
        <Cartao titulo="Projetos que gere">
          <Tabela cabecalho={["Projeto", "Fase", "RAG declarado", "Saúde calculada", "O que precisa de atenção"]}>
            {geridos.sort((a, b) => a.numero - b.numero).map((p) => {
              const s = saude.get(p.id)!;
              return (
                <tr key={p.id}>
                  <td className="px-2 py-1.5"><Link href={`/projetos/${p.id}`} className="hover:underline"><span className="font-mono text-xs">{p.codigo}</span> {p.nome}</Link></td>
                  <td className="px-2 py-1.5"><FaseEtiqueta fase={p.faseAtual} /></td>
                  <td className="px-2 py-1.5"><Rag valor={p.rag} /></td>
                  <td className="px-2 py-1.5"><RagCalculado valor={s.saude.global.cor} />{divergeDoDeclarado(p.rag, s.saude.global.cor) && <span className="ml-1 text-xs text-red-700">diverge</span>}</td>
                  <td className="px-2 py-1.5 text-xs text-slate-600">{[...s.saude.global.motivos, ...s.lacunas].slice(0, 3).join(" · ") || "Em dia"}</td>
                </tr>
              );
            })}
          </Tabela>
        </Cartao>
      )}

      <Cartao titulo={`As minhas ações (${acoes.length})`} acoes={<Link href="/acoes" className="text-xs text-slate-500 hover:underline">Ver lista completa</Link>}>
        <Tabela cabecalho={["Projeto", "Ação", "Data limite", "Estado"]} vazio={acoes.length === 0}>
          {acoes.slice(0, 15).map(({ r, codigo, nome }) => (
            <tr key={r.id}>
              <td className="px-2 py-1.5"><Link href={`/projetos/${r.projetoId}/registos`} className="hover:underline"><span className="font-mono text-xs">{codigo}</span> {nome}</Link></td>
              <td className="px-2 py-1.5">{r.descricao}</td>
              <td className="px-2 py-1.5">{dataPT(r.dataLimite)} {r.dataLimite && r.dataLimite < hoje && <Etiqueta cor="vermelho">Vencida</Etiqueta>}</td>
              <td className="px-2 py-1.5">
                {u.papelGlobal !== "leitor" && (
                  <form action={alterarEstadoRegisto} className="flex gap-1">
                    <input type="hidden" name="projetoId" value={r.projetoId} /><input type="hidden" name="id" value={r.id} /><input type="hidden" name="voltar" value="trabalho" />
                    <select name="estado" defaultValue={r.estado} aria-label="Estado" className="rounded border border-slate-300 text-xs"><option value="aberto">Aberto</option><option value="em_curso">Em curso</option><option value="fechado">Fechado</option></select>
                    <Botao variante="fantasma" className="text-xs">OK</Botao>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </Tabela>
      </Cartao>

      {recurso && (
        <Cartao titulo="Timesheet desta semana">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>Semana de {dataPT(semana)}: <strong>{Number(horasSemana?.h ?? 0)} h</strong> registadas de {Number(recurso.horasSemana)} h.</span>
            <LinkBotao href="/timesheet" variante="secundario">Registar horas</LinkBotao>
          </div>
        </Cartao>
      )}
      {pmo && <p className="text-xs text-slate-500">Como PMO vê todas as decisões de gate que pedem o papel PMO. A visão do portfolio está no <Link href="/" className="underline">Dashboard</Link>.</p>}
    </div>
  );
}
