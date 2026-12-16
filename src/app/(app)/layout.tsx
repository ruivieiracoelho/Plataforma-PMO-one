import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { sair } from "../acoes/auth";
import NavLink from "@/components/nav-link";
import { after } from "next/server";
import { executarAlertas } from "@/lib/alertas-servidor";

const NOME_PAPEL = { admin: "Administrador", pmo: "PMO", utilizador: "Utilizador", leitor: "Leitor" } as const;

function Secao({ children }: { children: React.ReactNode }) {
  return <p className="px-3 pt-4 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-400 first:pt-1">{children}</p>;
}

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const u = await exigirUtilizador();
  if (u.deveMudarPalavraPasse) redirect("/conta");
  // V3.2 · Alertas automáticos: a primeira visita do dia gera-os depois de responder (sem cron nem segredos).
  after(() => executarAlertas().catch((e) => console.error("Alertas automáticos falharam:", e)));
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.notificacoes)
    .where(and(eq(schema.notificacoes.utilizadorId, u.id), eq(schema.notificacoes.lida, false)));
  const gestao = u.papelGlobal === "admin" || u.papelGlobal === "pmo";
  return (
    <div className="flex min-h-screen">
      <aside className="nao-imprimir flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-4">
          <Link href="/" className="text-base font-semibold">Plataforma PMO</Link>
        </div>
        <nav className="flex-1 space-y-0.5 p-2 text-sm">
          <Secao>O meu dia</Secao>
          <NavLink href="/trabalho">O meu trabalho</NavLink>
          <NavLink href="/notificacoes">Notificações{n > 0 && <span className="ml-auto rounded-full bg-red-600 px-1.5 text-xs text-white">{n}</span>}</NavLink>
          {u.papelGlobal !== "leitor" && <NavLink href="/timesheet">Timesheet</NavLink>}
          <Secao>Portfolio</Secao>
          <NavLink href="/">Dashboard</NavLink>
          <NavLink href="/roadmap">Roadmap</NavLink>
          <NavLink href="/projetos">Projetos</NavLink>
          <NavLink href="/portfolios">Portfolios e programas</NavLink>
          <NavLink href="/intake">Pedidos de projeto</NavLink>
          <NavLink href="/priorizacao">Priorização</NavLink>
          {gestao && <NavLink href="/cenarios">Cenários what-if</NavLink>}
          {u.papelGlobal !== "leitor" && <><Secao>Recursos</Secao><NavLink href="/capacidade">Capacidade</NavLink></>}
          <Secao>Relatórios e conhecimento</Secao>
          <NavLink href="/relatorio">Relatório Steering</NavLink>
          <NavLink href="/licoes">Lições aprendidas</NavLink>
          {gestao && <Secao>Administração</Secao>}
          {u.papelGlobal === "admin" && <NavLink href="/admin/utilizadores">Utilizadores</NavLink>}
          {gestao && <NavLink href="/admin/modelos">Modelos de projeto</NavLink>}
          {gestao && <NavLink href="/admin/checklists">Checklists de fase</NavLink>}
          {gestao && <NavLink href="/admin/automacao">Alertas e limiares</NavLink>}
          {gestao && <NavLink href="/admin/importar">Importar projetos</NavLink>}
          {gestao && <NavLink href="/admin/auditoria">Auditoria</NavLink>}
        </nav>
        <div className="border-t border-slate-200 p-3 text-sm">
          <Link href="/conta" className="block font-medium hover:underline">{u.nome}</Link>
          <p className="text-xs text-slate-500">{NOME_PAPEL[u.papelGlobal]}</p>
          <form action={sair}><button className="mt-2 text-xs text-slate-600 hover:underline">Terminar sessão</button></form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-6">{children}</main>
    </div>
  );
}
