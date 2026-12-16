import { notFound } from "next/navigation";
import { exigirUtilizador } from "@/lib/auth";
import { Botao, Campo, Cartao, Entrada, Titulo } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { importarProjetos } from "@/app/acoes/importacao";

export default async function Importar({ searchParams }: PageProps<"/admin/importar">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal !== "admin" && u.papelGlobal !== "pmo") notFound();
  return (
    <div className="space-y-4">
      <Titulo sub="Cria projetos a partir de um ficheiro CSV. Cada projeto recebe um código PRJ novo; o código de origem fica na descrição. Importar o mesmo ficheiro outra vez não duplica projetos.">Importar projetos</Titulo>
      <Mensagens searchParams={searchParams} />
      <Cartao>
        <p className="mb-3 text-sm text-slate-600">
          Colunas: <code>nome</code> e <code>estado</code> (ativo, suspenso, encerrado, cancelado) obrigatórias; <code>codigo_origem</code>, <code>fase_plataforma</code> (START a FINISH) e <code>pasta</code> opcionais. Separador vírgula ou ponto e vírgula, UTF-8.
          A fase é definida diretamente, sem decisões de gate: use apenas para carga inicial.
        </p>
        <form action={importarProjetos} className="grid gap-2 sm:grid-cols-3 sm:items-end">
          <Campo rotulo="Ficheiro CSV"><Entrada type="file" name="ficheiro" accept=".csv,text/csv" required /></Campo>
          <Campo rotulo="Portfolio"><Entrada name="portfolio" placeholder="Importados" /></Campo>
          <div><Botao>Importar</Botao></div>
        </form>
      </Cartao>
    </div>
  );
}
