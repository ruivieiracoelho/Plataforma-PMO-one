import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { contextoProjetoPagina } from "@/lib/servico";
import { AreaTexto, Botao, Cartao, Campo, dataHoraPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { guardarCharter } from "@/app/acoes/projeto";

export default async function Charter({ params, searchParams }: PageProps<"/projetos/[id]/charter">) {
  const { id } = await params;
  const c = await contextoProjetoPagina(id);
  const [ch] = await db.select().from(schema.charters).where(eq(schema.charters.projetoId, id));
  const edita = c.pode("editar_charter");
  return (
    <div className="max-w-4xl space-y-4">
      <Mensagens searchParams={searchParams} />
      <form action={guardarCharter} className="space-y-4">
        <input type="hidden" name="projetoId" value={id} />
        <fieldset disabled={!edita} className="space-y-4">
          <Cartao titulo="AS IS · Situação atual">
            <Campo rotulo="Situação atual e problemas" ajuda="Como funciona hoje e que problemas existem."><AreaTexto name="asIs" rows={6} defaultValue={ch?.asIs ?? ""} /></Campo>
          </Cartao>
          <Cartao titulo="TO BE · Situação pretendida">
            <Campo rotulo="Situação pretendida e objetivos" ajuda="O que se quer alcançar, sem impor a solução."><AreaTexto name="toBe" rows={6} defaultValue={ch?.toBe ?? ""} /></Campo>
          </Cartao>
          <Cartao titulo="BIG PICTURE">
            <div className="grid gap-3 md:grid-cols-3">
              <Campo rotulo="Obstáculos"><AreaTexto name="obstaculos" rows={5} defaultValue={ch?.obstaculos ?? ""} /></Campo>
              <Campo rotulo="Riscos potenciais"><AreaTexto name="riscosPotenciais" rows={5} defaultValue={ch?.riscosPotenciais ?? ""} /></Campo>
              <Campo rotulo="Macro benefícios qualitativos"><AreaTexto name="macroBeneficios" rows={5} defaultValue={ch?.macroBeneficios ?? ""} /></Campo>
            </div>
          </Cartao>
        </fieldset>
        {edita ? <Botao>Guardar Project Charter</Botao> : <p className="text-sm text-slate-500">Só o Owner de negócio, o Gestor de Projeto e o PMO editam o Charter.</p>}
        {ch && <p className="text-xs text-slate-500">Última alteração: {dataHoraPT(ch.atualizadoEm)}</p>}
      </form>
    </div>
  );
}
