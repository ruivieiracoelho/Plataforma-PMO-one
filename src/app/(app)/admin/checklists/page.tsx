import { notFound } from "next/navigation";
import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { FASES, DESCRICAO_FASE } from "@/lib/dominio";
import { Botao, Campo, Cartao, Entrada, FaseEtiqueta, Selecao, Titulo } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { adicionarItemModelo, alterarItemModelo } from "@/app/acoes/admin";

export default async function Checklists({ searchParams }: PageProps<"/admin/checklists">) {
  const u = await exigirUtilizador();
  if (!(u.papelGlobal === "admin" || u.papelGlobal === "pmo")) notFound();
  const itens = await db.select().from(schema.modeloChecklist).orderBy(asc(schema.modeloChecklist.ordem));
  return (
    <div className="space-y-4">
      <Titulo sub="Artefactos exigidos em cada fase. Itens obrigatórios bloqueiam o pedido de gate. Alterações aplicam-se a projetos novos.">Checklists de fase</Titulo>
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 lg:grid-cols-2">
        {FASES.map((f) => (
          <Cartao key={f} titulo={<span className="flex items-center gap-2"><FaseEtiqueta fase={f} /> {DESCRICAO_FASE[f]}</span>}>
            <ul className="space-y-1.5 text-sm">
              {itens.filter((i) => i.fase === f).map((i) => (
                <li key={i.id}>
                  <form action={alterarItemModelo} className={`flex items-center justify-between gap-2 ${i.ativo ? "" : "opacity-50"}`}>
                    <input type="hidden" name="id" value={i.id} />
                    <span>{i.descricao} {i.chave && <span className="text-xs text-slate-400">(automático)</span>}</span>
                    <span className="flex shrink-0 items-center gap-2 text-xs">
                      <label className="flex items-center gap-1"><input type="checkbox" name="obrigatorio" defaultChecked={i.obrigatorio} /> Obrigatório</label>
                      <label className="flex items-center gap-1"><input type="checkbox" name="ativo" defaultChecked={i.ativo} /> Ativo</label>
                      <Botao variante="fantasma" className="text-xs">OK</Botao>
                    </span>
                  </form>
                </li>
              ))}
            </ul>
          </Cartao>
        ))}
        <Cartao titulo="Novo item">
          <form action={adicionarItemModelo} className="space-y-3">
            <Campo rotulo="Fase"><Selecao name="fase">{FASES.map((f) => <option key={f}>{f}</option>)}</Selecao></Campo>
            <Campo rotulo="Descrição"><Entrada name="descricao" required /></Campo>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="obrigatorio" defaultChecked /> Obrigatório</label>
            <Botao>Adicionar</Botao>
          </form>
        </Cartao>
      </div>
    </div>
  );
}
