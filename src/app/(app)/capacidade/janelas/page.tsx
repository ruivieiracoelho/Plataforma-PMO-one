import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { Botao, Cartao, Entrada, Etiqueta, Tabela, Titulo, dataPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { decidirReserva } from "@/app/acoes/avancado";

const ESTADO = { pendente: ["Pendente", "ambar"], confirmada: ["Confirmada", "verde"], recusada: ["Recusada", "vermelho"] } as const;

export default async function Janelas({ searchParams }: PageProps<"/capacidade/janelas">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal === "leitor") notFound();
  const pedinte = alias(schema.utilizadores, "pedinte");
  const rs = await db.select({ r: schema.reservas, equipa: schema.equipas.nome, resp: schema.equipas.responsavelId, recurso: schema.recursos.nome,
      codigo: schema.projetos.codigo, projeto: schema.projetos.nome, confidencial: schema.projetos.confidencial, pedidoPor: pedinte.nome })
    .from(schema.reservas).innerJoin(schema.equipas, eq(schema.reservas.equipaId, schema.equipas.id))
    .innerJoin(schema.projetos, eq(schema.reservas.projetoId, schema.projetos.id))
    .leftJoin(schema.recursos, eq(schema.reservas.recursoId, schema.recursos.id))
    .leftJoin(pedinte, eq(schema.reservas.pedidoPor, pedinte.id))
    .orderBy(desc(schema.reservas.criadoEm));
  const gestao = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  const decide = (resp: string | null) => gestao || resp === u.id;
  const pendentes = rs.filter((x) => x.r.estado === "pendente");
  return (
    <div className="space-y-4">
      <Titulo sub={<><Link href="/capacidade" className="hover:underline">← Capacidade</Link> · Períodos em que um projeto precisa de uma equipa garantida (ex.: testes de aceitação). Confirma o Responsável da equipa ou o PMO.</>}>Janelas críticas</Titulo>
      <Mensagens searchParams={searchParams} />
      <Cartao titulo={`Pedidos (${pendentes.length} pendente(s))`}>
        <Tabela cabecalho={["Projeto", "Equipa / pessoa", "Período", "Motivo", "Pedido por", "Estado", ""]} vazio={rs.length === 0}>
          {rs.map((x) => (
            <tr key={x.r.id}>
              <td className="px-2 py-1.5">{x.confidencial && !gestao ? "Projeto confidencial" : <Link className="hover:underline" href={`/projetos/${x.r.projetoId}/alocacoes`}>{x.codigo} · {x.projeto}</Link>}</td>
              <td className="px-2 py-1.5">{x.equipa}{x.recurso && ` · ${x.recurso}`}</td>
              <td className="px-2 py-1.5 whitespace-nowrap">{dataPT(x.r.inicio)} a {dataPT(x.r.fim)}</td>
              <td className="px-2 py-1.5">{x.r.motivo}</td>
              <td className="px-2 py-1.5">{x.pedidoPor ?? "—"}</td>
              <td className="px-2 py-1.5"><Etiqueta cor={ESTADO[x.r.estado][1]}>{ESTADO[x.r.estado][0]}</Etiqueta>{x.r.comentario && <div className="text-xs text-slate-500">{x.r.comentario}</div>}</td>
              <td className="px-2 py-1.5">
                {x.r.estado === "pendente" && decide(x.resp) && (
                  <form action={decidirReserva} className="flex gap-1">
                    <input type="hidden" name="id" value={x.r.id} />
                    <Entrada name="comentario" placeholder="Comentário" className="w-40" />
                    <Botao name="estado" value="confirmada">Confirmar</Botao>
                    <Botao name="estado" value="recusada" variante="secundario">Recusar</Botao>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </Tabela>
      </Cartao>
    </div>
  );
}
