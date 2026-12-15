import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { Botao, Cartao, Titulo, dataHoraPT } from "@/components/ui";
import { marcarNotificacoesLidas } from "@/app/acoes/projeto";

export default async function Notificacoes() {
  const u = await exigirUtilizador();
  const lista = await db.select().from(schema.notificacoes).where(eq(schema.notificacoes.utilizadorId, u.id)).orderBy(desc(schema.notificacoes.criadoEm)).limit(100);
  return (
    <div className="max-w-3xl space-y-4">
      <Titulo acoes={lista.some((n) => !n.lida) && <form action={marcarNotificacoesLidas}><Botao variante="secundario">Marcar todas como lidas</Botao></form>}>Notificações</Titulo>
      <Cartao>
        <ul className="divide-y divide-slate-100">
          {lista.map((n) => (
            <li key={n.id} className={`flex items-start justify-between gap-3 py-2 text-sm ${n.lida ? "text-slate-500" : "font-medium"}`}>
              <span>{!n.lida && <span className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-600" aria-label="Não lida" />}{n.ligacao ? <Link href={n.ligacao} className="hover:underline">{n.mensagem}</Link> : n.mensagem}</span>
              <span className="shrink-0 text-xs text-slate-400">{dataHoraPT(n.criadoEm)}</span>
            </li>
          ))}
          {lista.length === 0 && <li className="py-2 text-sm text-slate-500">Sem notificações.</li>}
        </ul>
      </Cartao>
    </div>
  );
}
