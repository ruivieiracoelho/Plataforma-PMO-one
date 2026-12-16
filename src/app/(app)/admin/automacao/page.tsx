import { desc, eq, isNotNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { CAMPOS_LIMIARES, LIMIARES } from "@/lib/saude";
import { lerLimiares } from "@/lib/configuracao";
import { lerAlertasAtivos } from "@/lib/alertas-servidor";
import { REGRAS_ALERTA } from "@/lib/alertas";
import { Botao, Cartao, Entrada, Tabela, Titulo, dataHoraPT } from "@/components/ui";
import Mensagens from "@/components/mensagens";
import { gerarAlertasAgora, guardarAlertasAtivos, guardarLimiares, reporLimiares } from "@/app/acoes/automacao";

export default async function Automacao({ searchParams }: PageProps<"/admin/automacao">) {
  const u = await exigirUtilizador();
  if (u.papelGlobal !== "admin" && u.papelGlobal !== "pmo") notFound();
  const [limiares, ativos, [ultima], recentes] = await Promise.all([
    lerLimiares(), lerAlertasAtivos(),
    db.select().from(schema.configuracoes).where(eq(schema.configuracoes.chave, "alertas_ultima_execucao")),
    db.select({ n: schema.notificacoes, nome: schema.utilizadores.nome }).from(schema.notificacoes)
      .innerJoin(schema.utilizadores, eq(schema.notificacoes.utilizadorId, schema.utilizadores.id))
      .where(isNotNull(schema.notificacoes.chave)).orderBy(desc(schema.notificacoes.criadoEm)).limit(15),
  ]);
  return (
    <div className="space-y-4">
      <Titulo sub="Regras que a plataforma aplica sozinha: alertas diários e limiares da saúde calculada.">Alertas e limiares</Titulo>
      <Mensagens searchParams={searchParams} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Alertas automáticos" acoes={<form action={gerarAlertasAgora}><Botao variante="secundario">Gerar agora</Botao></form>}>
          <p className="mb-3 text-sm text-slate-600">Correm uma vez por dia, na primeira visita à plataforma, e chegam às Notificações de cada pessoa. O mesmo alerta não se repete para a mesma pessoa no período indicado.
            {ultima && <> Última execução automática: <strong>{String(ultima.valor).split("-").reverse().join("/")}</strong>.</>}</p>
          <form action={guardarAlertasAtivos} className="space-y-2">
            {REGRAS_ALERTA.map((r) => (
              <label key={r.tipo} className="flex items-start gap-2 text-sm">
                <input type="checkbox" name={`alerta:${r.tipo}`} defaultChecked={ativos.has(r.tipo)} className="mt-1" />
                <span><span className="font-medium">{r.nome}</span><span className="block text-xs text-slate-500">Para: {r.para} · {r.repete}</span></span>
              </label>
            ))}
            <Botao className="mt-2">Guardar regras</Botao>
          </form>
        </Cartao>
        <Cartao titulo="Limiares da saúde calculada" acoes={<form action={reporLimiares}><Botao variante="fantasma" className="text-xs">Repor valores por omissão</Botao></form>}>
          <form action={guardarLimiares} className="space-y-2">
            {CAMPOS_LIMIARES.map((c) => (
              <label key={c.chave} className="flex items-center justify-between gap-3 text-sm">
                <span>{c.rotulo}<span className="block text-xs text-slate-400">por omissão {String(LIMIARES[c.chave]).replace(".", ",")}</span></span>
                <Entrada name={c.chave} type="number" step={c.passo} min={c.min} max={c.max} defaultValue={limiares[c.chave]} className="w-24 text-right" required />
              </label>
            ))}
            <Botao className="mt-2">Guardar limiares</Botao>
          </form>
        </Cartao>
      </div>
      <Cartao titulo="Últimos alertas gerados">
        <Tabela cabecalho={["Quando", "Para", "Mensagem", "Lida"]} vazio={recentes.length === 0}>
          {recentes.map(({ n, nome }) => (
            <tr key={n.id}><td className="px-2 py-1.5 whitespace-nowrap">{dataHoraPT(n.criadoEm)}</td><td className="px-2 py-1.5">{nome}</td><td className="px-2 py-1.5">{n.mensagem}</td><td className="px-2 py-1.5">{n.lida ? "Sim" : "Não"}</td></tr>
          ))}
        </Tabela>
      </Cartao>
    </div>
  );
}
