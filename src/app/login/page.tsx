import { redirect } from "next/navigation";
import { obterUtilizador } from "@/lib/auth";
import FormLogin from "./form";

export default async function PaginaLogin() {
  if (await obterUtilizador()) redirect("/");
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold">Plataforma PMO</h1>
        <p className="mb-5 text-sm text-slate-500">Projetos, portfolio e capacidade</p>
        <FormLogin />
      </div>
    </main>
  );
}
