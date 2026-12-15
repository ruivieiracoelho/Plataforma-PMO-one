import Link from "next/link";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { filtroVisibilidade } from "@/lib/servico";
import { Botao, Cartao, Entrada, Etiqueta, Titulo, dataPT } from "@/components/ui";

export default async function Licoes({ searchParams }: PageProps<"/licoes">) {
  const u = await exigirUtilizador();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const termo = `%${q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
  const lista = await db.select({ l: schema.licoesAprendidas, codigo: schema.projetos.codigo, nome: schema.projetos.nome }).from(schema.licoesAprendidas)
    .innerJoin(schema.projetos, eq(schema.licoesAprendidas.projetoId, schema.projetos.id))
    .where(and(filtroVisibilidade(u), q ? or(ilike(schema.licoesAprendidas.oQueCorreu, termo), ilike(schema.licoesAprendidas.recomendacao, termo), ilike(schema.licoesAprendidas.categoria, termo), ilike(schema.licoesAprendidas.etiquetas, termo), ilike(schema.projetos.nome, termo)) : undefined))
    .orderBy(desc(schema.licoesAprendidas.criadoEm)).limit(200);
  return (
    <div className="space-y-4">
      <Titulo sub="Pesquisa transversal às lições de todos os projetos que pode ver.">Lições aprendidas</Titulo>
      <form className="flex max-w-xl gap-2"><Entrada name="q" defaultValue={q} placeholder="Pesquisar (ex.: fornecedor, testes, migração)" /><Botao>Pesquisar</Botao></form>
      <div className="space-y-2">
        {lista.map(({ l, codigo, nome }) => (
          <Cartao key={l.id}>
            <p className="text-xs text-slate-500"><Link href={`/projetos/${l.projetoId}/fecho`} className="hover:underline"><span className="font-mono">{codigo}</span> {nome}</Link> · {dataPT(l.criadoEm)}</p>
            <p className="mt-1 text-sm"><Etiqueta>{l.categoria}</Etiqueta> <strong>{l.oQueCorreu}</strong></p>
            <p className="text-sm text-slate-700">→ {l.recomendacao}</p>
            {l.etiquetas && <p className="text-xs text-slate-500">#{l.etiquetas.split(",").map((e) => e.trim()).join(" #")}</p>}
          </Cartao>
        ))}
        {lista.length === 0 && <p className="text-sm text-slate-500">Sem resultados.</p>}
      </div>
    </div>
  );
}
